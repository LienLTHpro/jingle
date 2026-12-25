// Ghi âm → chữ bằng Web Speech API (tiếng Việt). Không gửi dữ liệu đi đâu ngoài dịch vụ nhận dạng của trình duyệt.
// Lưu ý: Safari iOS có webkitSpeechRecognition nhưng đôi khi không ổn định — luôn có đường lui sang ô gõ.

const SILENCE_MS = 1800;     // im lặng bao lâu thì tự dừng (sau khi đã nghe được chữ)
const NO_SPEECH_MS = 7000;   // mở mic mà không nói gì thì dừng

function Ctor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function isSupported() { return !!Ctor(); }

/** Diễn giải mã lỗi của Web Speech API thành câu tiếng Việt thân thiện. */
export function errorMessage(code) {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Khéo Chi chưa được dùng micro. Bạn cho phép micro trong cài đặt trình duyệt nhé.';
    case 'no-speech': return 'Mình chưa nghe thấy gì. Bạn thử nói lại gần máy hơn nhé.';
    case 'audio-capture': return 'Không tìm thấy micro trên máy này.';
    case 'network': return 'Nhận giọng nói cần mạng mà mạng đang chập chờn. Bạn gõ giúp mình nhé.';
    case 'language-not-supported': return 'Máy này chưa nghe được tiếng Việt. Bạn gõ giúp mình nhé.';
    case 'unsupported': return 'Trình duyệt này chưa hỗ trợ nghe trực tiếp. Bạn gõ hoặc bấm 🎤 trên bàn phím nhé.';
    default: return 'Mình chưa nghe được. Bạn thử lại hoặc gõ giúp mình nhé.';
  }
}

/**
 * Bắt đầu nghe. Trả về { stop() }.
 * onPartial(text)  — chữ tạm thời (đang nói)
 * onFinal(text)    — toàn bộ chữ đã chốt tới thời điểm hiện tại
 * onError(code, message)
 * onEnd(finalText) — luôn được gọi đúng 1 lần khi kết thúc (kể cả khi lỗi)
 */
export function listen({ onPartial, onFinal, onError, onEnd, lang = 'vi-VN' } = {}) {
  const C = Ctor();
  let ended = false;
  const finish = (text) => { if (ended) return; ended = true; clearTimeout(timer); onEnd?.(text); };

  if (!C) {
    queueMicrotask(() => { onError?.('unsupported', errorMessage('unsupported')); finish(''); });
    return { stop() {} };
  }

  const rec = new C();
  rec.lang = lang;
  rec.interimResults = true;
  rec.continuous = true;
  rec.maxAlternatives = 1;

  let finalText = '';
  let interim = '';
  let timer = null;
  let stopping = false;

  const arm = (ms) => { clearTimeout(timer); timer = setTimeout(() => stop(), ms); };

  rec.onstart = () => arm(NO_SPEECH_MS);
  rec.onresult = (e) => {
    // Ghép lại từ đầu để tránh lặp chữ (Chrome Android hay trả kết quả cộng dồn)
    let fin = '', tmp = '';
    for (let i = 0; i < e.results.length; i++) {
      const r = e.results[i];
      const t = r[0]?.transcript || '';
      if (r.isFinal) fin += t; else tmp += t;
    }
    const prevFinal = finalText;
    finalText = fin.replace(/\s+/g, ' ').trim();
    interim = tmp.replace(/\s+/g, ' ').trim();
    if (finalText !== prevFinal) onFinal?.(finalText);
    onPartial?.([finalText, interim].filter(Boolean).join(' '));
    arm(SILENCE_MS);
  };
  rec.onerror = (e) => {
    const code = e?.error || 'unknown';
    if (code === 'aborted' && stopping) return;
    // 'no-speech' khi đã có chữ thì coi như kết thúc bình thường
    if (code === 'no-speech' && (finalText || interim)) return;
    onError?.(code, errorMessage(code));
  };
  rec.onend = () => finish([finalText, interim].filter(Boolean).join(' ').trim());

  function stop() {
    if (ended || stopping) return;
    stopping = true;
    clearTimeout(timer);
    try { rec.stop(); } catch { finish([finalText, interim].filter(Boolean).join(' ').trim()); }
    // Một số trình duyệt không gọi onend — chốt sau 1,2s
    setTimeout(() => finish([finalText, interim].filter(Boolean).join(' ').trim()), 1200);
  }

  try { rec.start(); } catch (err) {
    queueMicrotask(() => { onError?.('start-failed', errorMessage('start-failed')); finish(''); });
  }

  return { stop, abort() { stopping = true; try { rec.abort(); } catch { /* bỏ qua */ } finish(''); } };
}

export default { isSupported, listen, errorMessage };
