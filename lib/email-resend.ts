/**
 * Resend 이메일 발송 헬퍼.
 *
 * 필수 환경 변수:
 *   RESEND_API_KEY  — Resend 대시보드에서 발급 (https://resend.com/api-keys)
 *   RESEND_FROM     — 발신 주소. Resend 에서 도메인 인증 후 사용 가능
 *                     예) "Ellena Family <noreply@ellena.family>"
 */
import { Resend } from 'resend';

function getResendClient(): Resend {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error('RESEND_API_KEY 환경 변수가 설정되지 않았습니다.');
  return new Resend(key);
}

function getFromAddress(): string {
  return process.env.RESEND_FROM ?? 'noreply@ellena.family';
}

// ─────────────────────────────────────────────
// 베타 출시 안내 이메일
// ─────────────────────────────────────────────

type BetaNoticeParams = {
  to: string;
  lang: string;
  appName: string;
};

function betaNoticeSubject(lang: string, appName: string): string {
  if (lang === 'ko')
    return `[${appName}] 공식 출시 안내 및 베타 그룹 평생 50% 할인 혜택`;
  if (lang === 'ja')
    return `[${appName}] 正式リリースのお知らせとベータグループ生涯50%割引特典`;
  if (lang === 'zh-cn' || lang === 'zh-tw')
    return `[${appName}] 正式上线通知及 Beta 群组终身 50% 折扣`;
  // en + others
  return `[${appName}] Official launch & your lifetime 50% beta discount`;
}

function betaNoticeHtml(lang: string, appName: string): string {
  if (lang === 'ko') {
    return `
<p>안녕하세요,</p>
<p><strong>${appName}</strong> 베타 테스터로 함께해 주셔서 감사합니다.</p>
<p>곧 공식 서비스가 시작될 예정입니다.</p>
<p>베타 기간 동안 가입하신 그룹은 공식 출시 후에도 <strong>평생 50% 할인</strong> 혜택을 받으실 수 있습니다.</p>
<p>앞으로도 더 나은 서비스로 보답하겠습니다. 감사합니다.</p>
`;
  }
  if (lang === 'ja') {
    return `
<p>こんにちは、</p>
<p><strong>${appName}</strong> のベータテスターとしてご参加いただきありがとうございます。</p>
<p>まもなく正式サービスが開始されます。</p>
<p>ベータ期間中に参加されたグループは、正式リリース後も<strong>生涯50%割引</strong>をお受けいただけます。</p>
<p>今後ともよろしくお願いいたします。</p>
`;
  }
  if (lang === 'zh-cn') {
    return `
<p>您好，</p>
<p>感谢您作为 <strong>${appName}</strong> 的 Beta 测试者参与其中。</p>
<p>正式服务即将上线。</p>
<p>您在 Beta 期间加入的群组在正式发布后仍可享受<strong>终身 50% 折扣</strong>优惠。</p>
<p>感谢您的支持！</p>
`;
  }
  if (lang === 'zh-tw') {
    return `
<p>您好，</p>
<p>感謝您參與 <strong>${appName}</strong> Beta 測試。</p>
<p>正式服務即將上線。</p>
<p>您在 Beta 期間加入的群組在正式發布後仍可享有<strong>終身 50% 折扣</strong>。</p>
<p>感謝您的支持！</p>
`;
  }
  if (lang === 'es') {
    return `
<p>Hola,</p>
<p>Gracias por participar como beta tester de <strong>${appName}</strong>.</p>
<p>El servicio oficial estará disponible pronto.</p>
<p>El grupo al que te uniste durante el beta seguirá disfrutando de un <strong>50% de descuento de por vida</strong> tras el lanzamiento oficial.</p>
<p>¡Gracias por tu apoyo!</p>
`;
  }
  if (lang === 'fr') {
    return `
<p>Bonjour,</p>
<p>Merci d'avoir participé au bêta de <strong>${appName}</strong>.</p>
<p>Le service officiel sera bientôt lancé.</p>
<p>Le groupe que vous avez rejoint pendant la bêta bénéficiera d'une <strong>remise à vie de 50 %</strong> après le lancement officiel.</p>
<p>Merci pour votre soutien !</p>
`;
  }
  if (lang === 'de') {
    return `
<p>Hallo,</p>
<p>Vielen Dank, dass Sie als Beta-Tester von <strong>${appName}</strong> mitgemacht haben.</p>
<p>Der offizielle Dienst wird bald starten.</p>
<p>Die Gruppe, der Sie während der Beta beigetreten sind, erhält nach dem offiziellen Launch einen <strong>lebenslangen Rabatt von 50 %</strong>.</p>
<p>Vielen Dank für Ihre Unterstützung!</p>
`;
  }
  if (lang === 'it') {
    return `
<p>Salve,</p>
<p>Grazie per aver partecipato come beta tester di <strong>${appName}</strong>.</p>
<p>Il servizio ufficiale sarà presto disponibile.</p>
<p>Il gruppo a cui ti sei unito durante la beta godrà di uno <strong>sconto del 50% a vita</strong> dopo il lancio ufficiale.</p>
<p>Grazie per il tuo supporto!</p>
`;
  }
  if (lang === 'pt') {
    return `
<p>Olá,</p>
<p>Obrigado por participar como beta tester de <strong>${appName}</strong>.</p>
<p>O serviço oficial será lançado em breve.</p>
<p>O grupo ao qual você se juntou durante o beta continuará com <strong>50% de desconto vitalício</strong> após o lançamento oficial.</p>
<p>Obrigado pelo seu apoio!</p>
`;
  }
  // default: English
  return `
<p>Hello,</p>
<p>Thank you for joining the beta of <strong>${appName}</strong>.</p>
<p>The official service is launching soon.</p>
<p>The group you joined during beta will continue to enjoy a <strong>lifetime 50% discount</strong> after the official launch.</p>
<p>Thank you for your support!</p>
`;
}

export async function sendBetaLaunchNotice(params: BetaNoticeParams): Promise<void> {
  const resend = getResendClient();
  const subject = betaNoticeSubject(params.lang, params.appName);
  const html = betaNoticeHtml(params.lang, params.appName);

  const { error } = await resend.emails.send({
    from: getFromAddress(),
    to: params.to,
    subject,
    html,
  });
  if (error) throw new Error(`Resend 발송 오류: ${error.message}`);
}

export type BatchNoticeItem = {
  to: string;
  lang: string;
  appName: string;
};

/**
 * Resend batch API 를 이용해 최대 100개씩 묶어 발송.
 * 반환값: { sent: number; failed: number }
 */
export async function sendBetaLaunchNoticeBatch(
  items: BatchNoticeItem[],
): Promise<{ sent: number; failed: number }> {
  if (items.length === 0) return { sent: 0, failed: 0 };

  const resend = getResendClient();
  const from = getFromAddress();
  const CHUNK = 100; // Resend batch 최대

  let sent = 0;
  let failed = 0;

  for (let i = 0; i < items.length; i += CHUNK) {
    const chunk = items.slice(i, i + CHUNK);
    const messages = chunk.map((item) => ({
      from,
      to: item.to,
      subject: betaNoticeSubject(item.lang, item.appName),
      html: betaNoticeHtml(item.lang, item.appName),
    }));

    const { data, error } = await resend.batch.send(messages);
    if (error) {
      console.error('Resend batch 오류:', error);
      failed += chunk.length;
      continue;
    }
    // data.data is the array of { id } per email
    const resultArray = Array.isArray(data?.data) ? data.data : [];
    sent += resultArray.length;
  }

  return { sent, failed };
}
