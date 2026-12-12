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
// 날짜 포맷 (YYYY-MM-DD → 언어별 표시)
// ─────────────────────────────────────────────

/** YYYY-MM-DD 유효성 검사 */
export function isValidLaunchDate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

function formatLaunchDate(lang: string, launchDate: string): string {
  const d = new Date(`${launchDate}T00:00:00Z`);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1;
  const day = d.getUTCDate();

  if (lang === 'ko') return `${y}년 ${m}월 ${day}일`;
  if (lang === 'ja') return `${y}年${m}月${day}日`;
  if (lang === 'zh-cn' || lang === 'zh-tw') return `${y}年${m}月${day}日`;
  if (lang === 'de') return `${day}.${m}.${y}`;
  const monthsEn = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  if (lang === 'es') {
    const months = [
      'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
      'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
    ];
    return `${day} de ${months[m - 1]} de ${y}`;
  }
  if (lang === 'fr') {
    const months = [
      'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
      'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
    ];
    return `${day} ${months[m - 1]} ${y}`;
  }
  if (lang === 'it') {
    const months = [
      'gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
      'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre',
    ];
    return `${day} ${months[m - 1]} ${y}`;
  }
  if (lang === 'pt') {
    const months = [
      'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
      'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
    ];
    return `${day} de ${months[m - 1]} de ${y}`;
  }
  return `${monthsEn[m - 1]} ${day}, ${y}`;
}

// ─────────────────────────────────────────────
// 베타 출시 안내 이메일
// isOwner=true  → 결제 안내 + 베타 그룹 50%
// isOwner=false → 소유자 문의 + 본인 그룹 생성 시 1회 50%
// adminPreview=true → 시스템 관리자 확인용 (제목·본문 상단에 표시)
// ─────────────────────────────────────────────

function adminPreviewPrefix(lang: string, isOwner: boolean): string {
  if (lang === 'ko') return isOwner ? '[관리자 확인용 · 소유자용] ' : '[관리자 확인용 · 멤버용] ';
  if (lang === 'ja') return isOwner ? '[管理者確認用・所有者向け] ' : '[管理者確認用・メンバー向け] ';
  if (lang === 'zh-cn') return isOwner ? '[管理员确认 · 所有者版] ' : '[管理员确认 · 成员版] ';
  if (lang === 'zh-tw') return isOwner ? '[管理員確認 · 擁有者版] ' : '[管理員確認 · 成員版] ';
  return isOwner ? '[Admin preview · Owner] ' : '[Admin preview · Member] ';
}

function adminPreviewBanner(lang: string, isOwner: boolean): string {
  if (lang === 'ko') {
    return `<p style="margin:0 0 12px;padding:8px 10px;background:#f3e8ff;border:1px solid #d8b4fe;border-radius:6px;color:#6b21a8;font-size:13px;"><strong>${isOwner ? '관리자 확인용 · 소유자용' : '관리자 확인용 · 멤버용'}</strong> — 실제 사용자에게 발송되는 본문 미리보기입니다.</p>`;
  }
  return `<p style="margin:0 0 12px;padding:8px 10px;background:#f3e8ff;border:1px solid #d8b4fe;border-radius:6px;color:#6b21a8;font-size:13px;"><strong>${isOwner ? 'Admin preview · Owner' : 'Admin preview · Member'}</strong> — Preview of the email sent to real users.</p>`;
}

function betaNoticeSubject(lang: string, appName: string, adminPreview?: boolean, isOwner?: boolean): string {
  let subject: string;
  if (lang === 'ko')
    subject = `[${appName}] 공식 출시 안내 및 베타 그룹 평생 50% 할인 혜택`;
  else if (lang === 'ja')
    subject = `[${appName}] 正式リリースのお知らせとベータグループ生涯50%割引特典`;
  else if (lang === 'zh-cn' || lang === 'zh-tw')
    subject = `[${appName}] 正式上线通知及 Beta 群组终身 50% 折扣`;
  else
    subject = `[${appName}] Official launch & your lifetime 50% beta discount`;

  if (adminPreview) {
    return `${adminPreviewPrefix(lang, isOwner === true)}${subject}`;
  }
  return subject;
}

function betaNoticeBodyHtml(
  lang: string,
  appName: string,
  launchDate: string,
  isOwner: boolean,
): string {
  const dateLabel = formatLaunchDate(lang, launchDate);

  if (lang === 'ko') {
    if (isOwner) {
      return `
<p>안녕하세요,</p>
<p><strong>${appName}</strong> 베타 테스터로 함께해 주셔서 감사합니다.</p>
<p>공식 서비스가 <strong>${dateLabel}</strong>부터 시작됩니다.</p>
<p>출시 이후에는 <strong>그룹 소유자의 구독 결제</strong>가 있어야 서비스를 계속 이용할 수 있습니다.</p>
<p>소유하신 베타 그룹에는 <strong>평생 50% 할인</strong>이 적용됩니다.</p>
<p>앱 안 결제/구독 화면에서 진행해 주세요. 감사합니다.</p>
`;
    }
    return `
<p>안녕하세요,</p>
<p><strong>${appName}</strong> 베타 테스터로 함께해 주셔서 감사합니다.</p>
<p>공식 서비스가 <strong>${dateLabel}</strong>부터 시작됩니다.</p>
<p>출시 후 대시보드 이용이 제한되면 <strong>그룹 소유자</strong>에게 구독/결제 여부를 문의해 주세요.</p>
<p>직접 그룹을 만드시면 해당 앱에서 <strong>1회에 한해 평생 50% 할인</strong>을 받으실 수 있습니다.</p>
<p>앞으로도 더 나은 서비스로 보답하겠습니다. 감사합니다.</p>
`;
  }

  if (lang === 'ja') {
    if (isOwner) {
      return `
<p>こんにちは、</p>
<p><strong>${appName}</strong> のベータテスターとしてご参加いただきありがとうございます。</p>
<p>正式サービスは<strong>${dateLabel}</strong>より開始されます。</p>
<p>リリース後は<strong>グループ所有者のサブスクリプション決済</strong>が必要です。</p>
<p>所有されているベータグループには<strong>生涯50%割引</strong>が適用されます。</p>
<p>アプリ内の決済画面からお進みください。ありがとうございます。</p>
`;
    }
    return `
<p>こんにちは、</p>
<p><strong>${appName}</strong> のベータテスターとしてご参加いただきありがとうございます。</p>
<p>正式サービスは<strong>${dateLabel}</strong>より開始されます。</p>
<p>リリース後にダッシュボードが使えない場合は、<strong>グループ所有者</strong>にサブスクリプション状況をご確認ください。</p>
<p>ご自身でグループを作成すると、このアプリで<strong>1回限り生涯50%割引</strong>を受けられます。</p>
<p>今後ともよろしくお願いいたします。</p>
`;
  }

  if (lang === 'zh-cn') {
    if (isOwner) {
      return `
<p>您好，</p>
<p>感谢您作为 <strong>${appName}</strong> 的 Beta 测试者参与其中。</p>
<p>正式服务将于<strong>${dateLabel}</strong>开始。</p>
<p>上线后需由<strong>群组所有者完成订阅付款</strong>才能继续使用。</p>
<p>您拥有的 Beta 群组可享受<strong>终身 50% 折扣</strong>。</p>
<p>请在应用内付款/订阅页面完成操作。感谢您的支持！</p>
`;
    }
    return `
<p>您好，</p>
<p>感谢您作为 <strong>${appName}</strong> 的 Beta 测试者参与其中。</p>
<p>正式服务将于<strong>${dateLabel}</strong>开始。</p>
<p>若上线后无法使用仪表盘，请向<strong>群组所有者</strong>确认订阅/付款情况。</p>
<p>若您自行创建群组，可在本应用享受<strong>一次终身 50% 折扣</strong>。</p>
<p>感谢您的支持！</p>
`;
  }

  if (lang === 'zh-tw') {
    if (isOwner) {
      return `
<p>您好，</p>
<p>感謝您參與 <strong>${appName}</strong> Beta 測試。</p>
<p>正式服務將於<strong>${dateLabel}</strong>開始。</p>
<p>上線後需由<strong>群組擁有者完成訂閱付款</strong>才能繼續使用。</p>
<p>您擁有的 Beta 群組可享有<strong>終身 50% 折扣</strong>。</p>
<p>請在應用內付款/訂閱頁面完成操作。感謝您的支持！</p>
`;
    }
    return `
<p>您好，</p>
<p>感謝您參與 <strong>${appName}</strong> Beta 測試。</p>
<p>正式服務將於<strong>${dateLabel}</strong>開始。</p>
<p>若上線後無法使用儀表板，請向<strong>群組擁有者</strong>確認訂閱/付款情形。</p>
<p>若您自行建立群組，可在本應用享有<strong>一次終身 50% 折扣</strong>。</p>
<p>感謝您的支持！</p>
`;
  }

  if (lang === 'es') {
    if (isOwner) {
      return `
<p>Hola,</p>
<p>Gracias por participar como beta tester de <strong>${appName}</strong>.</p>
<p>El servicio oficial comenzará el <strong>${dateLabel}</strong>.</p>
<p>Después del lanzamiento, se necesita la <strong>suscripción del propietario del grupo</strong> para seguir usando el servicio.</p>
<p>Tu grupo beta tiene un <strong>50% de descuento de por vida</strong>.</p>
<p>Continúa desde la pantalla de pago de la app. ¡Gracias!</p>
`;
    }
    return `
<p>Hola,</p>
<p>Gracias por participar como beta tester de <strong>${appName}</strong>.</p>
<p>El servicio oficial comenzará el <strong>${dateLabel}</strong>.</p>
<p>Si no puedes acceder al panel después del lanzamiento, contacta al <strong>propietario del grupo</strong> sobre la suscripción.</p>
<p>Si creas tu propio grupo, puedes obtener un <strong>50% de descuento de por vida una sola vez</strong> en esta app.</p>
<p>¡Gracias por tu apoyo!</p>
`;
  }

  if (lang === 'fr') {
    if (isOwner) {
      return `
<p>Bonjour,</p>
<p>Merci d'avoir participé au bêta de <strong>${appName}</strong>.</p>
<p>Le service officiel débutera le <strong>${dateLabel}</strong>.</p>
<p>Après le lancement, l'<strong>abonnement du propriétaire du groupe</strong> est requis pour continuer.</p>
<p>Votre groupe bêta bénéficie d'une <strong>remise à vie de 50 %</strong>.</p>
<p>Merci de procéder via l'écran de paiement de l'application.</p>
`;
    }
    return `
<p>Bonjour,</p>
<p>Merci d'avoir participé au bêta de <strong>${appName}</strong>.</p>
<p>Le service officiel débutera le <strong>${dateLabel}</strong>.</p>
<p>Si le tableau de bord est inaccessible après le lancement, contactez le <strong>propriétaire du groupe</strong> au sujet de l'abonnement.</p>
<p>Si vous créez votre propre groupe, vous pouvez obtenir une <strong>remise à vie de 50 % une seule fois</strong> pour cette app.</p>
<p>Merci pour votre soutien !</p>
`;
  }

  if (lang === 'de') {
    if (isOwner) {
      return `
<p>Hallo,</p>
<p>Vielen Dank, dass Sie als Beta-Tester von <strong>${appName}</strong> mitgemacht haben.</p>
<p>Der offizielle Dienst startet am <strong>${dateLabel}</strong>.</p>
<p>Nach dem Launch ist ein <strong>Abo durch den Gruppeninhaber</strong> erforderlich.</p>
<p>Ihre Beta-Gruppe erhält einen <strong>lebenslangen Rabatt von 50 %</strong>.</p>
<p>Bitte fahren Sie im Zahlungsbildschirm der App fort. Danke!</p>
`;
    }
    return `
<p>Hallo,</p>
<p>Vielen Dank, dass Sie als Beta-Tester von <strong>${appName}</strong> mitgemacht haben.</p>
<p>Der offizielle Dienst startet am <strong>${dateLabel}</strong>.</p>
<p>Wenn das Dashboard nach dem Launch nicht zugänglich ist, fragen Sie den <strong>Gruppeninhaber</strong> nach dem Abo.</p>
<p>Wenn Sie eine eigene Gruppe erstellen, erhalten Sie in dieser App <strong>einmalig einen lebenslangen 50 %-Rabatt</strong>.</p>
<p>Vielen Dank für Ihre Unterstützung!</p>
`;
  }

  if (lang === 'it') {
    if (isOwner) {
      return `
<p>Salve,</p>
<p>Grazie per aver partecipato come beta tester di <strong>${appName}</strong>.</p>
<p>Il servizio ufficiale inizierà il <strong>${dateLabel}</strong>.</p>
<p>Dopo il lancio è necessario l'<strong>abbonamento del proprietario del gruppo</strong>.</p>
<p>Il tuo gruppo beta ha uno <strong>sconto del 50% a vita</strong>.</p>
<p>Procedi dalla schermata di pagamento dell'app. Grazie!</p>
`;
    }
    return `
<p>Salve,</p>
<p>Grazie per aver partecipato come beta tester di <strong>${appName}</strong>.</p>
<p>Il servizio ufficiale inizierà il <strong>${dateLabel}</strong>.</p>
<p>Se dopo il lancio non puoi accedere alla dashboard, contatta il <strong>proprietario del gruppo</strong> sull'abbonamento.</p>
<p>Se crei un tuo gruppo, puoi ottenere uno <strong>sconto del 50% a vita una sola volta</strong> in questa app.</p>
<p>Grazie per il tuo supporto!</p>
`;
  }

  if (lang === 'pt') {
    if (isOwner) {
      return `
<p>Olá,</p>
<p>Obrigado por participar como beta tester de <strong>${appName}</strong>.</p>
<p>O serviço oficial começará em <strong>${dateLabel}</strong>.</p>
<p>Após o lançamento, é necessária a <strong>assinatura do proprietário do grupo</strong>.</p>
<p>Seu grupo beta tem <strong>50% de desconto vitalício</strong>.</p>
<p>Continue na tela de pagamento do app. Obrigado!</p>
`;
    }
    return `
<p>Olá,</p>
<p>Obrigado por participar como beta tester de <strong>${appName}</strong>.</p>
<p>O serviço oficial começará em <strong>${dateLabel}</strong>.</p>
<p>Se o painel ficar inacessível após o lançamento, fale com o <strong>proprietário do grupo</strong> sobre a assinatura.</p>
<p>Se criar seu próprio grupo, você pode obter <strong>50% de desconto vitalício uma vez</strong> neste app.</p>
<p>Obrigado pelo seu apoio!</p>
`;
  }

  // default: English
  if (isOwner) {
    return `
<p>Hello,</p>
<p>Thank you for joining the beta of <strong>${appName}</strong>.</p>
<p>The official service will start on <strong>${dateLabel}</strong>.</p>
<p>After launch, a <strong>subscription paid by the group owner</strong> is required to keep using the service.</p>
<p>Your beta group receives a <strong>lifetime 50% discount</strong>.</p>
<p>Please continue from the in-app billing screen. Thank you!</p>
`;
  }
  return `
<p>Hello,</p>
<p>Thank you for joining the beta of <strong>${appName}</strong>.</p>
<p>The official service will start on <strong>${dateLabel}</strong>.</p>
<p>If the dashboard is unavailable after launch, please ask the <strong>group owner</strong> about the subscription.</p>
<p>If you create your own group, you can get a <strong>one-time lifetime 50% discount</strong> for this app.</p>
<p>Thank you for your support!</p>
`;
}

function betaNoticeHtml(
  lang: string,
  appName: string,
  launchDate: string,
  isOwner: boolean,
  adminPreview?: boolean,
): string {
  const body = betaNoticeBodyHtml(lang, appName, launchDate, isOwner);
  if (!adminPreview) return body;
  return `${adminPreviewBanner(lang, isOwner)}${body}`;
}

export type BatchNoticeItem = {
  to: string;
  lang: string;
  appName: string;
  launchDate: string;
  isOwner: boolean;
  adminPreview?: boolean;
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
  const CHUNK = 100;

  let sent = 0;
  let failed = 0;

  for (let i = 0; i < items.length; i += CHUNK) {
    const chunk = items.slice(i, i + CHUNK);
    const messages = chunk.map((item) => ({
      from,
      to: item.to,
      subject: betaNoticeSubject(item.lang, item.appName, item.adminPreview, item.isOwner),
      html: betaNoticeHtml(
        item.lang,
        item.appName,
        item.launchDate,
        item.isOwner,
        item.adminPreview,
      ),
    }));

    const { data, error } = await resend.batch.send(messages);
    if (error) {
      console.error('Resend batch 오류:', error);
      failed += chunk.length;
      continue;
    }
    const resultArray = Array.isArray(data?.data) ? data.data : [];
    sent += resultArray.length;
  }

  return { sent, failed };
}
