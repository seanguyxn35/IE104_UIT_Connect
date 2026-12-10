// Gọi Gemini API, trả JSON theo schema. Khóa GEMINI_API_KEY chỉ ở backend/.env, không bao giờ đưa xuống frontend.
// Mọi trường hợp bất thường đổi thành AppError { code, message }:
//   503 AI_UNAVAILABLE (chưa có khóa) | 422 AI_REFUSED | 502 AI_FAILED / AI_TRUNCATED / AI_BAD_OUTPUT
import { config } from '../config.js';
import { AppError } from './errors.js';

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const TIMEOUT_MS = 30_000; // mỗi lần gọi
const BI_CHAN = ['SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII'];

// Phân biệt lỗi cấu hình (khóa, model, vùng) với lỗi tạm thời, để người đọc biết cần sửa gì.
// Thông báo chỉ có mã trạng thái của Google, không có khóa hay nội dung yêu cầu.
export function loiTuGemini(status, loi, model) {
  const ma = `${status}${loi?.status ? ' ' + loi.status : ''}`;
  if (status === 429) return new AppError(502, 'AI_FAILED', 'Trợ lý AI đã hết hạn mức của nhà cung cấp, hãy thử lại sau.');
  if (status === 404) {
    return new AppError(502, 'AI_CONFIG', `Model "${model}" không tồn tại hoặc không được dùng với khóa này (Gemini ${ma}). Kiểm tra biến GEMINI_MODEL.`);
  }
  if (status === 401 || status === 403 || (status === 400 && /api key|permission|location|billing/i.test(loi?.message ?? ''))) {
    return new AppError(502, 'AI_CONFIG', `Khóa Gemini bị từ chối (Gemini ${ma}). Kiểm tra GEMINI_API_KEY và việc dùng Gemini ở vùng đặt máy chủ.`);
  }
  if (status === 400) return new AppError(502, 'AI_CONFIG', `Gemini không nhận yêu cầu (${ma}). Báo người quản trị xem log.`);
  return new AppError(502, 'AI_FAILED', `Trợ lý AI đang bận (Gemini ${ma}), thử lại sau.`);
}

export async function goiGemini(
  { system, user, schema, maxTokens },
  { apiKey = config.geminiApiKey, model = config.geminiModel, fetchFn = fetch } = {},
) {
  if (!apiKey) throw new AppError(503, 'AI_UNAVAILABLE', 'Trợ lý AI chưa được bật.');
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: user }] }],
    generationConfig: { maxOutputTokens: maxTokens, responseMimeType: 'application/json', responseSchema: schema },
  });
  let res;
  let data;
  // Mạng chập chờn, quá lâu hoặc Gemini quá tải (500, 503) thì thử lại một lần
  for (let lan = 1; ; lan++) {
    try {
      res = await fetchFn(`${BASE}/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      data = await res.json();
    } catch (err) {
      // Chỉ ghi loại lỗi, không ghi nội dung yêu cầu hay khóa
      console.error(`Gemini ${model} lần ${lan} không kết nối được: ${err.name} ${err.cause?.code ?? ''}`);
      if (lan < 2) continue;
      throw new AppError(502, 'AI_FAILED', err.name === 'TimeoutError'
        ? 'Trợ lý AI phản hồi quá lâu, hãy thử lại.'
        : 'Không kết nối được trợ lý AI.');
    }
    if (res.ok) break;
    console.error(`Gemini ${model} lần ${lan} trả lỗi ${res.status}: ${data?.error?.status ?? ''}`);
    if (lan < 2 && [500, 503].includes(res.status)) continue;
    throw loiTuGemini(res.status, data?.error, model);
  }
  const ketQua = data.candidates?.[0];
  if (data.promptFeedback?.blockReason || BI_CHAN.includes(ketQua?.finishReason)) {
    throw new AppError(422, 'AI_REFUSED', 'Trợ lý AI từ chối xử lý nội dung này.');
  }
  if (ketQua?.finishReason === 'MAX_TOKENS') throw new AppError(502, 'AI_TRUNCATED', 'Kết quả AI bị cắt ngắn, thử lại.');
  const text = (ketQua?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? '').join('');
  let json;
  try { json = JSON.parse(text); } catch { /* xử lý bên dưới */ }
  if (!json || typeof json !== 'object') throw new AppError(502, 'AI_BAD_OUTPUT', 'Trợ lý AI trả kết quả không hợp lệ.');
  return {
    json,
    tokensIn: data.usageMetadata?.promptTokenCount ?? null,
    tokensOut: data.usageMetadata?.candidatesTokenCount ?? null,
  };
}
