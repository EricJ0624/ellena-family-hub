import type { SupabaseClient } from '@supabase/supabase-js';
import { isValidLang, type LangCode } from '@/lib/language-fonts';

export type NotificationMessageParams = Record<string, string | number | null | undefined>;

type Msg = { title: string; body: string };

/** 언어별 문구. 누락 언어는 en → ko 순으로 폴백. */
type LangMsgMap = Partial<Record<LangCode, Msg>> & { ko: Msg; en: Msg };

function fill(template: string, params: NotificationMessageParams): string {
  return template.replace(/\{(\w+)\}/g, (_m, key: string) => {
    const value = params[key];
    if (value == null) return '';
    return String(value);
  });
}

function pickLangMsg(map: LangMsgMap, lang: LangCode): Msg {
  return map[lang] || map.en || map.ko;
}

/** 정적 이벤트 → 전 언어 문구 */
const STATIC: Record<string, LangMsgMap> = {
  TASK_ASSIGNED: {
    ko: { title: '✅ 새 임무 할당', body: '당신에게 가족 임무가 할당되었습니다.' },
    en: { title: '✅ New task assigned', body: 'A family task was assigned to you.' },
    ja: { title: '✅ 新しいタスク割当', body: 'ファミリータスクが割り当てられました。' },
    'zh-CN': { title: '✅ 新任务分配', body: '已为你分配家庭任务。' },
    'zh-TW': { title: '✅ 新任務分配', body: '已為你分配家庭任務。' },
    es: { title: '✅ Nueva tarea asignada', body: 'Se te asignó una tarea familiar.' },
    fr: { title: '✅ Nouvelle tâche assignée', body: 'Une tâche familiale vous a été assignée.' },
    de: { title: '✅ Neue Aufgabe zugewiesen', body: 'Ihnen wurde eine Familienaufgabe zugewiesen.' },
    it: { title: '✅ Nuovo compito assegnato', body: 'Ti è stato assegnato un compito familiare.' },
    pt: { title: '✅ Nova tarefa atribuída', body: 'Uma tarefa familiar foi atribuída a você.' },
  },
  TASK_OPEN_CREATED: {
    ko: { title: '✅ 새 가족 임무', body: '담당자 없는(누구나) 임무가 등록되었습니다.' },
    en: { title: '✅ New family task', body: 'An open (anyone) family task was created.' },
    ja: { title: '✅ 新しいファミリータスク', body: '担当者なし（誰でも）のタスクが登録されました。' },
    'zh-CN': { title: '✅ 新家庭任务', body: '已登记无负责人（任何人）的任务。' },
    'zh-TW': { title: '✅ 新家庭任務', body: '已登記無負責人（任何人）的任務。' },
    es: { title: '✅ Nueva tarea familiar', body: 'Se registró una tarea abierta (cualquiera).' },
    fr: { title: '✅ Nouvelle tâche familiale', body: 'Une tâche ouverte (n’importe qui) a été créée.' },
    de: { title: '✅ Neue Familienaufgabe', body: 'Eine offene (jeder) Aufgabe wurde erstellt.' },
    it: { title: '✅ Nuovo compito familiare', body: 'È stato creato un compito aperto (chiunque).' },
    pt: { title: '✅ Nova tarefa familiar', body: 'Uma tarefa aberta (qualquer um) foi criada.' },
  },
  TASK_COMPLETED: {
    ko: { title: '✅ 임무 완료', body: '가족 임무가 완료되었습니다.' },
    en: { title: '✅ Task completed', body: 'A family task was completed.' },
    ja: { title: '✅ タスク完了', body: 'ファミリータスクが完了しました。' },
    'zh-CN': { title: '✅ 任务完成', body: '家庭任务已完成。' },
    'zh-TW': { title: '✅ 任務完成', body: '家庭任務已完成。' },
    es: { title: '✅ Tarea completada', body: 'Se completó una tarea familiar.' },
    fr: { title: '✅ Tâche terminée', body: 'Une tâche familiale a été terminée.' },
    de: { title: '✅ Aufgabe erledigt', body: 'Eine Familienaufgabe wurde erledigt.' },
    it: { title: '✅ Compito completato', body: 'Un compito familiare è stato completato.' },
    pt: { title: '✅ Tarefa concluída', body: 'Uma tarefa familiar foi concluída.' },
  },
  TASK_CLAIMED: {
    ko: { title: '✅ 임무 담당 확정', body: '가족 멤버가 「누구나」임무를 맡았습니다.' },
    en: { title: '✅ Task claimed', body: 'A family member claimed an open task.' },
    ja: { title: '✅ タスク担当確定', body: 'メンバーが「誰でも」タスクを引き受けました。' },
    'zh-CN': { title: '✅ 任务认领', body: '家庭成员认领了「任何人」任务。' },
    'zh-TW': { title: '✅ 任務認領', body: '家庭成員認領了「任何人」任務。' },
    es: { title: '✅ Tarea reclamada', body: 'Un miembro reclamó una tarea abierta.' },
    fr: { title: '✅ Tâche prise en charge', body: 'Un membre a pris une tâche ouverte.' },
    de: { title: '✅ Aufgabe übernommen', body: 'Ein Mitglied hat eine offene Aufgabe übernommen.' },
    it: { title: '✅ Compito preso', body: 'Un membro ha preso un compito aperto.' },
    pt: { title: '✅ Tarefa assumida', body: 'Um membro assumiu uma tarefa aberta.' },
  },
  CALENDAR_EVENT_CREATED: {
    ko: { title: '📅 새 가족 일정', body: '새 일정이 등록되었습니다.' },
    en: { title: '📅 New family event', body: 'A new event was added.' },
    ja: { title: '📅 新しい家族の予定', body: '新しい予定が登録されました。' },
    'zh-CN': { title: '📅 新家庭日程', body: '已添加新日程。' },
    'zh-TW': { title: '📅 新家庭行程', body: '已新增行程。' },
    es: { title: '📅 Nuevo evento familiar', body: 'Se registró un nuevo evento.' },
    fr: { title: '📅 Nouvel événement familial', body: 'Un nouvel événement a été ajouté.' },
    de: { title: '📅 Neuer Familientermin', body: 'Ein neuer Termin wurde hinzugefügt.' },
    it: { title: '📅 Nuovo evento familiare', body: 'È stato aggiunto un nuovo evento.' },
    pt: { title: '📅 Novo evento familiar', body: 'Um novo evento foi adicionado.' },
  },
  CALENDAR_EVENT_UPDATED: {
    ko: { title: '📅 일정 수정', body: '가족 일정이 수정되었습니다.' },
    en: { title: '📅 Event updated', body: 'A family event was updated.' },
    ja: { title: '📅 予定の更新', body: '家族の予定が更新されました。' },
    'zh-CN': { title: '📅 日程已更新', body: '家庭日程已更新。' },
    'zh-TW': { title: '📅 行程已更新', body: '家庭行程已更新。' },
    es: { title: '📅 Evento actualizado', body: 'Se actualizó un evento familiar.' },
    fr: { title: '📅 Événement mis à jour', body: 'Un événement familial a été mis à jour.' },
    de: { title: '📅 Termin aktualisiert', body: 'Ein Familientermin wurde aktualisiert.' },
    it: { title: '📅 Evento aggiornato', body: 'Un evento familiare è stato aggiornato.' },
    pt: { title: '📅 Evento atualizado', body: 'Um evento familiar foi atualizado.' },
  },
  CALENDAR_EVENT_DELETED: {
    ko: { title: '📅 일정 삭제', body: '가족 일정이 삭제되었습니다.' },
    en: { title: '📅 Event deleted', body: 'A family event was deleted.' },
    ja: { title: '📅 予定の削除', body: '家族の予定が削除されました。' },
    'zh-CN': { title: '📅 日程已删除', body: '家庭日程已删除。' },
    'zh-TW': { title: '📅 行程已刪除', body: '家庭行程已刪除。' },
    es: { title: '📅 Evento eliminado', body: 'Se eliminó un evento familiar.' },
    fr: { title: '📅 Événement supprimé', body: 'Un événement familial a été supprimé.' },
    de: { title: '📅 Termin gelöscht', body: 'Ein Familientermin wurde gelöscht.' },
    it: { title: '📅 Evento eliminato', body: 'Un evento familiare è stato eliminato.' },
    pt: { title: '📅 Evento excluído', body: 'Um evento familiar foi excluído.' },
  },
  CHAT_MESSAGE: {
    ko: { title: '💬 새 채팅 메시지', body: '가족 채팅에 새 메시지가 있습니다.' },
    en: { title: '💬 New chat message', body: 'There is a new family chat message.' },
    ja: { title: '💬 新しいチャット', body: 'ファミリーチャットに新しいメッセージがあります。' },
    'zh-CN': { title: '💬 新聊天消息', body: '家庭聊天有新消息。' },
    'zh-TW': { title: '💬 新聊天訊息', body: '家庭聊天有新訊息。' },
    es: { title: '💬 Nuevo mensaje', body: 'Hay un nuevo mensaje en el chat familiar.' },
    fr: { title: '💬 Nouveau message', body: 'Nouveau message dans le chat familial.' },
    de: { title: '💬 Neue Chat-Nachricht', body: 'Neue Nachricht im Familienchat.' },
    it: { title: '💬 Nuovo messaggio', body: 'C’è un nuovo messaggio nella chat familiare.' },
    pt: { title: '💬 Nova mensagem', body: 'Há uma nova mensagem no chat familiar.' },
  },
  CHAT_MESSAGE_PHOTO: {
    ko: { title: '💬 새 채팅 사진', body: '가족 채팅에 새 사진이 있습니다.' },
    en: { title: '💬 New chat photo', body: 'There is a new photo in family chat.' },
    ja: { title: '💬 新しいチャット写真', body: 'ファミリーチャットに新しい写真があります。' },
    'zh-CN': { title: '💬 新聊天照片', body: '家庭聊天有新照片。' },
    'zh-TW': { title: '💬 新聊天照片', body: '家庭聊天有新照片。' },
    es: { title: '💬 Nueva foto', body: 'Hay una nueva foto en el chat familiar.' },
    fr: { title: '💬 Nouvelle photo', body: 'Nouvelle photo dans le chat familial.' },
    de: { title: '💬 Neues Chat-Foto', body: 'Neues Foto im Familienchat.' },
    it: { title: '💬 Nuova foto', body: 'C’è una nuova foto nella chat familiare.' },
    pt: { title: '💬 Nova foto', body: 'Há uma nova foto no chat familiar.' },
  },
  LOCATION_REQUEST: {
    ko: { title: '📍 위치 요청', body: '{name}님이 당신의 위치를 요청했습니다.' },
    en: { title: '📍 Location request', body: '{name} requested your location.' },
    ja: { title: '📍 位置リクエスト', body: '{name}さんがあなたの位置情報をリクエストしました。' },
    'zh-CN': { title: '📍 位置请求', body: '{name}请求了你的位置。' },
    'zh-TW': { title: '📍 位置請求', body: '{name}請求了你的位置。' },
    es: { title: '📍 Solicitud de ubicación', body: '{name} solicitó tu ubicación.' },
    fr: { title: '📍 Demande de position', body: '{name} a demandé votre position.' },
    de: { title: '📍 Standortanfrage', body: '{name} hat Ihren Standort angefragt.' },
    it: { title: '📍 Richiesta posizione', body: '{name} ha richiesto la tua posizione.' },
    pt: { title: '📍 Pedido de localização', body: '{name} pediu sua localização.' },
  },
  LOCATION_COME_HERE: {
    ko: { title: '📍 일루와 요청', body: '{name}님이 당신에게 일루와를 요청했습니다.' },
    en: { title: '📍 Come here request', body: '{name} asked you to come here.' },
    ja: { title: '📍 来てリクエスト', body: '{name}さんがあなたに「来て」をリクエストしました。' },
    'zh-CN': { title: '📍 过来请求', body: '{name}请求你过来。' },
    'zh-TW': { title: '📍 過來請求', body: '{name}請求你過來。' },
    es: { title: '📍 Solicitud de venir', body: '{name} te pidió que vengas.' },
    fr: { title: '📍 Demande de venir', body: '{name} vous a demandé de venir.' },
    de: { title: '📍 Komm-her-Anfrage', body: '{name} hat Sie gebeten zu kommen.' },
    it: { title: '📍 Richiesta di venire', body: '{name} ti ha chiesto di venire.' },
    pt: { title: '📍 Pedido para vir', body: '{name} pediu para você vir.' },
  },
  LOCATION_IM_HERE: {
    ko: { title: '📍 나여기', body: '{name}님이 위치를 공유했습니다.' },
    en: { title: '📍 I’m here', body: '{name} shared their location.' },
    ja: { title: '📍 ここにいる', body: '{name}さんが位置情報を共有しました。' },
    'zh-CN': { title: '📍 我在这里', body: '{name}分享了位置。' },
    'zh-TW': { title: '📍 我在這裡', body: '{name}分享了位置。' },
    es: { title: '📍 Estoy aquí', body: '{name} compartió su ubicación.' },
    fr: { title: '📍 Je suis ici', body: '{name} a partagé sa position.' },
    de: { title: '📍 Ich bin hier', body: '{name} hat den Standort geteilt.' },
    it: { title: '📍 Sono qui', body: '{name} ha condiviso la posizione.' },
    pt: { title: '📍 Estou aqui', body: '{name} compartilhou a localização.' },
  },
  LOCATION_RESPONSE_ACCEPT: {
    ko: { title: '📍 위치 요청 승인', body: '상대방이 위치 요청을 승인했습니다.' },
    en: { title: '📍 Location approved', body: 'Your location request was approved.' },
    ja: { title: '📍 位置リクエスト承認', body: '相手が位置リクエストを承認しました。' },
    'zh-CN': { title: '📍 位置请求已批准', body: '对方已批准位置请求。' },
    'zh-TW': { title: '📍 位置請求已批准', body: '對方已批准位置請求。' },
    es: { title: '📍 Ubicación aprobada', body: 'Tu solicitud de ubicación fue aprobada.' },
    fr: { title: '📍 Position acceptée', body: 'Votre demande de position a été acceptée.' },
    de: { title: '📍 Standort genehmigt', body: 'Ihre Standortanfrage wurde genehmigt.' },
    it: { title: '📍 Posizione approvata', body: 'La richiesta di posizione è stata approvata.' },
    pt: { title: '📍 Localização aprovada', body: 'Seu pedido de localização foi aprovado.' },
  },
  LOCATION_RESPONSE_REJECT: {
    ko: { title: '📍 위치 요청 거절', body: '상대방이 위치 요청을 거절했습니다.' },
    en: { title: '📍 Location declined', body: 'Your location request was declined.' },
    ja: { title: '📍 位置リクエスト拒否', body: '相手が位置リクエストを拒否しました。' },
    'zh-CN': { title: '📍 位置请求已拒绝', body: '对方已拒绝位置请求。' },
    'zh-TW': { title: '📍 位置請求已拒絕', body: '對方已拒絕位置請求。' },
    es: { title: '📍 Ubicación rechazada', body: 'Tu solicitud de ubicación fue rechazada.' },
    fr: { title: '📍 Position refusée', body: 'Votre demande de position a été refusée.' },
    de: { title: '📍 Standort abgelehnt', body: 'Ihre Standortanfrage wurde abgelehnt.' },
    it: { title: '📍 Posizione rifiutata', body: 'La richiesta di posizione è stata rifiutata.' },
    pt: { title: '📍 Localização recusada', body: 'Seu pedido de localização foi recusado.' },
  },
  PIGGY_OPEN_REQUEST: {
    ko: { title: '🐷 저금통 개봉 요청', body: '멤버가 저금통 개봉을 요청했습니다.' },
    en: { title: '🐷 Piggy open request', body: 'A member requested to open the piggy bank.' },
    ja: { title: '🐷 貯金箱オープン申請', body: 'メンバーが貯金箱のオープンを申請しました。' },
    'zh-CN': { title: '🐷 存钱罐开启请求', body: '成员请求开启存钱罐。' },
    'zh-TW': { title: '🐷 存錢罐開啟請求', body: '成員請求開啟存錢罐。' },
    es: { title: '🐷 Solicitud de apertura', body: 'Un miembro pidió abrir la alcancía.' },
    fr: { title: '🐷 Demande d’ouverture', body: 'Un membre a demandé d’ouvrir la tirelire.' },
    de: { title: '🐷 Öffnungsanfrage', body: 'Ein Mitglied hat das Öffnen der Sparbüchse beantragt.' },
    it: { title: '🐷 Richiesta di apertura', body: 'Un membro ha chiesto di aprire il salvadanaio.' },
    pt: { title: '🐷 Pedido de abertura', body: 'Um membro pediu para abrir o cofrinho.' },
  },
  PIGGY_OPEN_APPROVED: {
    ko: { title: '🐷 개봉 승인', body: '저금통 개봉 요청이 승인되었습니다.' },
    en: { title: '🐷 Open approved', body: 'The piggy bank open request was approved.' },
    ja: { title: '🐷 オープン承認', body: '貯金箱オープン申請が承認されました。' },
    'zh-CN': { title: '🐷 开启已批准', body: '存钱罐开启请求已批准。' },
    'zh-TW': { title: '🐷 開啟已批准', body: '存錢罐開啟請求已批准。' },
    es: { title: '🐷 Apertura aprobada', body: 'Se aprobó la apertura de la alcancía.' },
    fr: { title: '🐷 Ouverture approuvée', body: 'L’ouverture de la tirelire a été approuvée.' },
    de: { title: '🐷 Öffnung genehmigt', body: 'Die Öffnungsanfrage wurde genehmigt.' },
    it: { title: '🐷 Apertura approvata', body: 'La richiesta di apertura è stata approvata.' },
    pt: { title: '🐷 Abertura aprovada', body: 'O pedido de abertura foi aprovado.' },
  },
  PIGGY_OPEN_REJECTED: {
    ko: { title: '🐷 개봉 거절', body: '저금통 개봉 요청이 거절되었습니다.' },
    en: { title: '🐷 Open declined', body: 'The piggy bank open request was declined.' },
    ja: { title: '🐷 オープン拒否', body: '貯金箱オープン申請が拒否されました。' },
    'zh-CN': { title: '🐷 开启已拒绝', body: '存钱罐开启请求已拒绝。' },
    'zh-TW': { title: '🐷 開啟已拒絕', body: '存錢罐開啟請求已拒絕。' },
    es: { title: '🐷 Apertura rechazada', body: 'Se rechazó la apertura de la alcancía.' },
    fr: { title: '🐷 Ouverture refusée', body: 'L’ouverture de la tirelire a été refusée.' },
    de: { title: '🐷 Öffnung abgelehnt', body: 'Die Öffnungsanfrage wurde abgelehnt.' },
    it: { title: '🐷 Apertura rifiutata', body: 'La richiesta di apertura è stata rifiutata.' },
    pt: { title: '🐷 Abertura recusada', body: 'O pedido de abertura foi recusado.' },
  },
  PIGGY_ACCOUNT_REQUEST: {
    ko: { title: '🐷 저금통 생성 요청', body: '멤버가 저금통 생성을 요청했습니다.' },
    en: { title: '🐷 Piggy create request', body: 'A member requested a piggy bank account.' },
    ja: { title: '🐷 貯金箱作成申請', body: 'メンバーが貯金箱の作成を申請しました。' },
    'zh-CN': { title: '🐷 存钱罐创建请求', body: '成员请求创建存钱罐。' },
    'zh-TW': { title: '🐷 存錢罐建立請求', body: '成員請求建立存錢罐。' },
    es: { title: '🐷 Solicitud de alcancía', body: 'Un miembro pidió crear una alcancía.' },
    fr: { title: '🐷 Demande de tirelire', body: 'Un membre a demandé une tirelire.' },
    de: { title: '🐷 Sparbüchsen-Anfrage', body: 'Ein Mitglied hat eine Sparbüchse beantragt.' },
    it: { title: '🐷 Richiesta salvadanaio', body: 'Un membro ha chiesto un salvadanaio.' },
    pt: { title: '🐷 Pedido de cofrinho', body: 'Um membro pediu um cofrinho.' },
  },
  PIGGY_ACCOUNT_APPROVED: {
    ko: { title: '🐷 저금통 승인', body: '저금통 생성 요청이 승인되었습니다.' },
    en: { title: '🐷 Piggy approved', body: 'The piggy bank request was approved.' },
    ja: { title: '🐷 貯金箱承認', body: '貯金箱作成申請が承認されました。' },
    'zh-CN': { title: '🐷 存钱罐已批准', body: '存钱罐创建请求已批准。' },
    'zh-TW': { title: '🐷 存錢罐已批准', body: '存錢罐建立請求已批准。' },
    es: { title: '🐷 Alcancía aprobada', body: 'Se aprobó la solicitud de alcancía.' },
    fr: { title: '🐷 Tirelire approuvée', body: 'La demande de tirelire a été approuvée.' },
    de: { title: '🐷 Sparbüchse genehmigt', body: 'Die Sparbüchsen-Anfrage wurde genehmigt.' },
    it: { title: '🐷 Salvadanaio approvato', body: 'La richiesta del salvadanaio è stata approvata.' },
    pt: { title: '🐷 Cofrinho aprovado', body: 'O pedido de cofrinho foi aprovado.' },
  },
  PIGGY_ACCOUNT_REJECTED: {
    ko: { title: '🐷 저금통 거절', body: '저금통 생성 요청이 거절되었습니다.' },
    en: { title: '🐷 Piggy declined', body: 'The piggy bank request was declined.' },
    ja: { title: '🐷 貯金箱拒否', body: '貯金箱作成申請が拒否されました。' },
    'zh-CN': { title: '🐷 存钱罐已拒绝', body: '存钱罐创建请求已拒绝。' },
    'zh-TW': { title: '🐷 存錢罐已拒絕', body: '存錢罐建立請求已拒絕。' },
    es: { title: '🐷 Alcancía rechazada', body: 'Se rechazó la solicitud de alcancía.' },
    fr: { title: '🐷 Tirelire refusée', body: 'La demande de tirelire a été refusée.' },
    de: { title: '🐷 Sparbüchse abgelehnt', body: 'Die Sparbüchsen-Anfrage wurde abgelehnt.' },
    it: { title: '🐷 Salvadanaio rifiutato', body: 'La richiesta del salvadanaio è stata rifiutata.' },
    pt: { title: '🐷 Cofrinho recusado', body: 'O pedido de cofrinho foi recusado.' },
  },
  PIGGY_ALLOWANCE: {
    ko: { title: '🐷 용돈 지급', body: '용돈이 지급되었습니다.' },
    en: { title: '🐷 Allowance paid', body: 'Allowance was paid.' },
    ja: { title: '🐷 おこづかい支給', body: 'おこづかいが支給されました。' },
    'zh-CN': { title: '🐷 零花钱发放', body: '已发放零花钱。' },
    'zh-TW': { title: '🐷 零用錢發放', body: '已發放零用錢。' },
    es: { title: '🐷 Mesada pagada', body: 'Se pagó la mesada.' },
    fr: { title: '🐷 Argent de poche versé', body: 'L’argent de poche a été versé.' },
    de: { title: '🐷 Taschengeld ausgezahlt', body: 'Taschengeld wurde ausgezahlt.' },
    it: { title: '🐷 Paghetta versata', body: 'La paghetta è stata versata.' },
    pt: { title: '🐷 Mesada paga', body: 'A mesada foi paga.' },
  },
  PIGGY_DEPOSIT: {
    ko: { title: '🐷 저금통 입금', body: '저금통에 입금되었습니다.' },
    en: { title: '🐷 Piggy deposit', body: 'Money was deposited into the piggy bank.' },
    ja: { title: '🐷 貯金箱入金', body: '貯金箱に入金されました。' },
    'zh-CN': { title: '🐷 存钱罐入账', body: '已存入存钱罐。' },
    'zh-TW': { title: '🐷 存錢罐入帳', body: '已存入存錢罐。' },
    es: { title: '🐷 Depósito en alcancía', body: 'Se depositó en la alcancía.' },
    fr: { title: '🐷 Dépôt tirelire', body: 'Un dépôt a été fait dans la tirelire.' },
    de: { title: '🐷 Sparbüchsen-Einzahlung', body: 'Es wurde in die Sparbüchse eingezahlt.' },
    it: { title: '🐷 Deposito salvadanaio', body: 'È stato depositato nel salvadanaio.' },
    pt: { title: '🐷 Depósito no cofrinho', body: 'Foi depositado no cofrinho.' },
  },
  PIGGY_BANK_WITHDRAW_REQUEST: {
    ko: { title: '🏦 은행 → 용돈 요청', body: '멤버가 은행계좌에서 용돈으로 인출을 요청했습니다.' },
    en: { title: '🏦 Bank → allowance request', body: 'A member requested a bank-to-allowance withdrawal.' },
    ja: { title: '🏦 銀行→おこづかい申請', body: 'メンバーが銀行口座からおこづかいへの引出を申請しました。' },
    'zh-CN': { title: '🏦 银行→零花钱请求', body: '成员请求从银行账户提取到零花钱。' },
    'zh-TW': { title: '🏦 銀行→零用錢請求', body: '成員請求從銀行帳戶提取到零用錢。' },
    es: { title: '🏦 Banco → mesada', body: 'Un miembro pidió retirar del banco a la mesada.' },
    fr: { title: '🏦 Banque → argent de poche', body: 'Un membre a demandé un retrait banque → argent de poche.' },
    de: { title: '🏦 Bank → Taschengeld', body: 'Ein Mitglied beantragte eine Auszahlung Bank → Taschengeld.' },
    it: { title: '🏦 Banca → paghetta', body: 'Un membro ha chiesto un prelievo banca → paghetta.' },
    pt: { title: '🏦 Banco → mesada', body: 'Um membro pediu saque do banco para a mesada.' },
  },
  PIGGY_BANK_WITHDRAW_APPROVED: {
    ko: { title: '🏦 은행 인출 승인', body: '은행 → 용돈 요청이 승인되었습니다.' },
    en: { title: '🏦 Bank withdrawal approved', body: 'The bank → allowance request was approved.' },
    ja: { title: '🏦 銀行引出承認', body: '銀行→おこづかい申請が承認されました。' },
    'zh-CN': { title: '🏦 银行提取已批准', body: '银行→零花钱请求已批准。' },
    'zh-TW': { title: '🏦 銀行提取已批准', body: '銀行→零用錢請求已批准。' },
    es: { title: '🏦 Retiro bancario aprobado', body: 'Se aprobó la solicitud banco → mesada.' },
    fr: { title: '🏦 Retrait banque approuvé', body: 'La demande banque → argent de poche a été approuvée.' },
    de: { title: '🏦 Bankauszahlung genehmigt', body: 'Die Anfrage Bank → Taschengeld wurde genehmigt.' },
    it: { title: '🏦 Prelievo banca approvato', body: 'La richiesta banca → paghetta è stata approvata.' },
    pt: { title: '🏦 Saque bancário aprovado', body: 'O pedido banco → mesada foi aprovado.' },
  },
  PIGGY_BANK_WITHDRAW_REJECTED: {
    ko: { title: '🏦 은행 인출 거절', body: '은행 → 용돈 요청이 거절되었습니다.' },
    en: { title: '🏦 Bank withdrawal declined', body: 'The bank → allowance request was declined.' },
    ja: { title: '🏦 銀行引出拒否', body: '銀行→おこづかい申請が拒否されました。' },
    'zh-CN': { title: '🏦 银行提取已拒绝', body: '银行→零花钱请求已拒绝。' },
    'zh-TW': { title: '🏦 銀行提取已拒絕', body: '銀行→零用錢請求已拒絕。' },
    es: { title: '🏦 Retiro bancario rechazado', body: 'Se rechazó la solicitud banco → mesada.' },
    fr: { title: '🏦 Retrait banque refusé', body: 'La demande banque → argent de poche a été refusée.' },
    de: { title: '🏦 Bankauszahlung abgelehnt', body: 'Die Anfrage Bank → Taschengeld wurde abgelehnt.' },
    it: { title: '🏦 Prelievo banca rifiutato', body: 'La richiesta banca → paghetta è stata rifiutata.' },
    pt: { title: '🏦 Saque bancário recusado', body: 'O pedido banco → mesada foi recusado.' },
  },
  PIGGY_BANK_DEPOSIT: {
    ko: { title: '🏦 은행계좌 입금', body: '은행계좌에 입금되었습니다.' },
    en: { title: '🏦 Bank deposit', body: 'Money was deposited into the bank account.' },
    ja: { title: '🏦 銀行口座入金', body: '銀行口座に入金されました。' },
    'zh-CN': { title: '🏦 银行账户入账', body: '已存入银行账户。' },
    'zh-TW': { title: '🏦 銀行帳戶入帳', body: '已存入銀行帳戶。' },
    es: { title: '🏦 Depósito bancario', body: 'Se depositó en la cuenta bancaria.' },
    fr: { title: '🏦 Dépôt bancaire', body: 'Un dépôt a été fait sur le compte bancaire.' },
    de: { title: '🏦 Bankeinzahlung', body: 'Es wurde auf das Bankkonto eingezahlt.' },
    it: { title: '🏦 Deposito bancario', body: 'È stato depositato sul conto bancario.' },
    pt: { title: '🏦 Depósito bancário', body: 'Foi depositado na conta bancária.' },
  },
  GAME_SESSION_CREATED: {
    ko: { title: '🎲 가족 게임', body: '새 게임 로비가 열렸습니다.' },
    en: { title: '🎲 Family game', body: 'A new game lobby was opened.' },
    ja: { title: '🎲 ファミリーゲーム', body: '新しいゲームロビーが開きました。' },
    'zh-CN': { title: '🎲 家庭游戏', body: '新的游戏大厅已开启。' },
    'zh-TW': { title: '🎲 家庭遊戲', body: '新的遊戲大廳已開啟。' },
    es: { title: '🎲 Juego familiar', body: 'Se abrió un nuevo lobby de juego.' },
    fr: { title: '🎲 Jeu familial', body: 'Un nouveau lobby de jeu a été ouvert.' },
    de: { title: '🎲 Familienspiel', body: 'Eine neue Spiel-Lobby wurde geöffnet.' },
    it: { title: '🎲 Gioco familiare', body: 'È stata aperta una nuova lobby di gioco.' },
    pt: { title: '🎲 Jogo familiar', body: 'Um novo lobby de jogo foi aberto.' },
  },
  GAME_LOBBY_JOINED: {
    ko: { title: '🎲 게임 참가', body: '가족 멤버가 게임 로비에 참가했습니다.' },
    en: { title: '🎲 Game joined', body: 'A family member joined the game lobby.' },
    ja: { title: '🎲 ゲーム参加', body: 'メンバーがゲームロビーに参加しました。' },
    'zh-CN': { title: '🎲 加入游戏', body: '家庭成员加入了游戏大厅。' },
    'zh-TW': { title: '🎲 加入遊戲', body: '家庭成員加入了遊戲大廳。' },
    es: { title: '🎲 Se unió al juego', body: 'Un miembro se unió al lobby.' },
    fr: { title: '🎲 A rejoint le jeu', body: 'Un membre a rejoint le lobby.' },
    de: { title: '🎲 Spiel beigetreten', body: 'Ein Mitglied ist der Lobby beigetreten.' },
    it: { title: '🎲 Entrato nel gioco', body: 'Un membro è entrato nella lobby.' },
    pt: { title: '🎲 Entrou no jogo', body: 'Um membro entrou no lobby.' },
  },
  TRAVEL_TRIP_CREATED: {
    ko: { title: '✈️ 새 여행', body: '새 여행이 등록되었습니다: {tripTitle}' },
    en: { title: '✈️ New trip', body: 'A new trip was created: {tripTitle}' },
    ja: { title: '✈️ 新しい旅行', body: '新しい旅行が登録されました: {tripTitle}' },
    'zh-CN': { title: '✈️ 新旅行', body: '已登记新旅行：{tripTitle}' },
    'zh-TW': { title: '✈️ 新旅行', body: '已登記新旅行：{tripTitle}' },
    es: { title: '✈️ Nuevo viaje', body: 'Se registró un nuevo viaje: {tripTitle}' },
    fr: { title: '✈️ Nouveau voyage', body: 'Un nouveau voyage a été créé : {tripTitle}' },
    de: { title: '✈️ Neue Reise', body: 'Eine neue Reise wurde erstellt: {tripTitle}' },
    it: { title: '✈️ Nuovo viaggio', body: 'È stato creato un nuovo viaggio: {tripTitle}' },
    pt: { title: '✈️ Nova viagem', body: 'Uma nova viagem foi criada: {tripTitle}' },
  },
  TRAVEL_DETAIL_CHANGED: {
    ko: { title: '✈️ 여행 일정 변경', body: '{summary}' },
    en: { title: '✈️ Trip updated', body: '{summary}' },
    ja: { title: '✈️ 旅行の更新', body: '{summary}' },
    'zh-CN': { title: '✈️ 旅行已更新', body: '{summary}' },
    'zh-TW': { title: '✈️ 旅行已更新', body: '{summary}' },
    es: { title: '✈️ Viaje actualizado', body: '{summary}' },
    fr: { title: '✈️ Voyage mis à jour', body: '{summary}' },
    de: { title: '✈️ Reise aktualisiert', body: '{summary}' },
    it: { title: '✈️ Viaggio aggiornato', body: '{summary}' },
    pt: { title: '✈️ Viagem atualizada', body: '{summary}' },
  },
  GROUP_JOIN_REQUEST: {
    ko: { title: '그룹 가입 요청', body: '{name}님이 초대 코드로 가입을 요청했습니다.' },
    en: { title: 'Join request', body: '{name} requested to join with an invite code.' },
    ja: { title: 'グループ参加申請', body: '{name}さんが招待コードで参加を申請しました。' },
    'zh-CN': { title: '加入群组请求', body: '{name}使用邀请码申请加入。' },
    'zh-TW': { title: '加入群組請求', body: '{name}使用邀請碼申請加入。' },
    es: { title: 'Solicitud de unión', body: '{name} pidió unirse con un código de invitación.' },
    fr: { title: 'Demande d’adhésion', body: '{name} a demandé à rejoindre avec un code d’invitation.' },
    de: { title: 'Beitrittsanfrage', body: '{name} hat mit einem Einladungscode den Beitritt beantragt.' },
    it: { title: 'Richiesta di adesione', body: '{name} ha chiesto di unirsi con un codice invito.' },
    pt: { title: 'Pedido de entrada', body: '{name} pediu para entrar com um código de convite.' },
  },
  GROUP_JOIN_APPROVED: {
    ko: { title: '그룹 가입 승인', body: '그룹 가입 요청이 승인되었습니다.' },
    en: { title: 'Join approved', body: 'Your join request was approved.' },
    ja: { title: 'グループ参加承認', body: 'グループ参加申請が承認されました。' },
    'zh-CN': { title: '加入已批准', body: '加入群组请求已批准。' },
    'zh-TW': { title: '加入已批准', body: '加入群組請求已批准。' },
    es: { title: 'Unión aprobada', body: 'Tu solicitud de unión fue aprobada.' },
    fr: { title: 'Adhésion approuvée', body: 'Votre demande d’adhésion a été approuvée.' },
    de: { title: 'Beitritt genehmigt', body: 'Ihre Beitrittsanfrage wurde genehmigt.' },
    it: { title: 'Adesione approvata', body: 'La richiesta di adesione è stata approvata.' },
    pt: { title: 'Entrada aprovada', body: 'Seu pedido de entrada foi aprovado.' },
  },
  GROUP_JOIN_REJECTED: {
    ko: { title: '그룹 가입 거절', body: '그룹 가입 요청이 거절되었습니다.' },
    en: { title: 'Join declined', body: 'Your join request was declined.' },
    ja: { title: 'グループ参加拒否', body: 'グループ参加申請が拒否されました。' },
    'zh-CN': { title: '加入已拒绝', body: '加入群组请求已拒绝。' },
    'zh-TW': { title: '加入已拒絕', body: '加入群組請求已拒絕。' },
    es: { title: 'Unión rechazada', body: 'Tu solicitud de unión fue rechazada.' },
    fr: { title: 'Adhésion refusée', body: 'Votre demande d’adhésion a été refusée.' },
    de: { title: 'Beitritt abgelehnt', body: 'Ihre Beitrittsanfrage wurde abgelehnt.' },
    it: { title: 'Adesione rifiutata', body: 'La richiesta di adesione è stata rifiutata.' },
    pt: { title: 'Entrada recusada', body: 'Seu pedido de entrada foi recusado.' },
  },
  SUPPORT_TICKET_REPLY: {
    ko: { title: '💬 시스템 관리자 답장', body: '{summary}' },
    en: { title: '💬 System admin reply', body: '{summary}' },
    ja: { title: '💬 システム管理者の返信', body: '{summary}' },
    'zh-CN': { title: '💬 系统管理员回复', body: '{summary}' },
    'zh-TW': { title: '💬 系統管理員回覆', body: '{summary}' },
    es: { title: '💬 Respuesta del administrador', body: '{summary}' },
    fr: { title: '💬 Réponse de l’admin système', body: '{summary}' },
    de: { title: '💬 Antwort des Systemadmins', body: '{summary}' },
    it: { title: '💬 Risposta admin di sistema', body: '{summary}' },
    pt: { title: '💬 Resposta do admin do sistema', body: '{summary}' },
  },
  DASHBOARD_ACCESS_REQUEST: {
    ko: { title: '🔑 대시보드 접근 요청', body: '{summary}' },
    en: { title: '🔑 Dashboard access request', body: '{summary}' },
    ja: { title: '🔑 ダッシュボードアクセス申請', body: '{summary}' },
    'zh-CN': { title: '🔑 仪表盘访问申请', body: '{summary}' },
    'zh-TW': { title: '🔑 儀表板存取申請', body: '{summary}' },
    es: { title: '🔑 Solicitud de acceso al panel', body: '{summary}' },
    fr: { title: '🔑 Demande d’accès au tableau de bord', body: '{summary}' },
    de: { title: '🔑 Dashboard-Zugriffsanfrage', body: '{summary}' },
    it: { title: '🔑 Richiesta accesso dashboard', body: '{summary}' },
    pt: { title: '🔑 Pedido de acesso ao painel', body: '{summary}' },
  },
};

const TASK_REMINDER_BODY: LangMsgMap = {
  ko: { title: '', body: '임무 마감 1시간 전입니다.' },
  en: { title: '', body: 'Your task is due in 1 hour.' },
  ja: { title: '', body: 'タスク締切の1時間前です。' },
  'zh-CN': { title: '', body: '任务将在1小时后截止。' },
  'zh-TW': { title: '', body: '任務將在1小時後截止。' },
  es: { title: '', body: 'La tarea vence en 1 hora.' },
  fr: { title: '', body: 'La tâche est due dans 1 heure.' },
  de: { title: '', body: 'Die Aufgabe ist in 1 Stunde fällig.' },
  it: { title: '', body: 'Il compito scade tra 1 ora.' },
  pt: { title: '', body: 'A tarefa vence em 1 hora.' },
};

const TASK_REMINDER_BODY_MINUTES: LangMsgMap = {
  ko: { title: '', body: '임무 마감 {offsetMinutes}분 전입니다.' },
  en: { title: '', body: 'Your task is due in {offsetMinutes} minutes.' },
  ja: { title: '', body: 'タスク締切の{offsetMinutes}分前です。' },
  'zh-CN': { title: '', body: '任务将在{offsetMinutes}分钟后截止。' },
  'zh-TW': { title: '', body: '任務將在{offsetMinutes}分鐘後截止。' },
  es: { title: '', body: 'La tarea vence en {offsetMinutes} minutos.' },
  fr: { title: '', body: 'La tâche est due dans {offsetMinutes} minutes.' },
  de: { title: '', body: 'Die Aufgabe ist in {offsetMinutes} Minuten fällig.' },
  it: { title: '', body: 'Il compito scade tra {offsetMinutes} minuti.' },
  pt: { title: '', body: 'A tarefa vence em {offsetMinutes} minutos.' },
};

const TASK_REMINDER_TITLE: LangMsgMap = {
  ko: { title: '⏰ 마감된 가족 임무가 있습니다', body: '' },
  en: { title: '⏰ A family task is due soon', body: '' },
  ja: { title: '⏰ 締切が近いファミリータスクがあります', body: '' },
  'zh-CN': { title: '⏰ 有即将到期的家庭任务', body: '' },
  'zh-TW': { title: '⏰ 有即將到期的家庭任務', body: '' },
  es: { title: '⏰ Hay una tarea familiar por vencer', body: '' },
  fr: { title: '⏰ Une tâche familiale arrive à échéance', body: '' },
  de: { title: '⏰ Eine Familienaufgabe ist bald fällig', body: '' },
  it: { title: '⏰ Un compito familiare scade presto', body: '' },
  pt: { title: '⏰ Uma tarefa familiar vence em breve', body: '' },
};

const CALENDAR_REMINDER_TITLE: LangMsgMap = {
  ko: { title: '📅 다가오는 가족 일정', body: '' },
  en: { title: '📅 Upcoming family event', body: '' },
  ja: { title: '📅 近づいている家族の予定', body: '' },
  'zh-CN': { title: '📅 即将到来的家庭日程', body: '' },
  'zh-TW': { title: '📅 即將到來的家庭行程', body: '' },
  es: { title: '📅 Próximo evento familiar', body: '' },
  fr: { title: '📅 Événement familial à venir', body: '' },
  de: { title: '📅 Bevorstehender Familientermin', body: '' },
  it: { title: '📅 Prossimo evento familiare', body: '' },
  pt: { title: '📅 Próximo evento familiar', body: '' },
};

function calendarReminderBody(lang: LangCode, daysUntil: number): string {
  const map: Record<string, LangMsgMap> = {
    today: {
      ko: { title: '', body: '오늘 일정이 있어요.' },
      en: { title: '', body: 'You have an event today.' },
      ja: { title: '', body: '今日の予定があります。' },
      'zh-CN': { title: '', body: '今天有日程。' },
      'zh-TW': { title: '', body: '今天有行程。' },
      es: { title: '', body: 'Tienes un evento hoy.' },
      fr: { title: '', body: 'Vous avez un événement aujourd’hui.' },
      de: { title: '', body: 'Sie haben heute einen Termin.' },
      it: { title: '', body: 'Hai un evento oggi.' },
      pt: { title: '', body: 'Você tem um evento hoje.' },
    },
    tomorrow: {
      ko: { title: '', body: '내일 일정이 있어요.' },
      en: { title: '', body: 'You have an event tomorrow.' },
      ja: { title: '', body: '明日の予定があります。' },
      'zh-CN': { title: '', body: '明天有日程。' },
      'zh-TW': { title: '', body: '明天有行程。' },
      es: { title: '', body: 'Tienes un evento mañana.' },
      fr: { title: '', body: 'Vous avez un événement demain.' },
      de: { title: '', body: 'Sie haben morgen einen Termin.' },
      it: { title: '', body: 'Hai un evento domani.' },
      pt: { title: '', body: 'Você tem um evento amanhã.' },
    },
    later: {
      ko: { title: '', body: '{daysUntil}일 뒤 일정이 있어요.' },
      en: { title: '', body: 'You have an event in {daysUntil} days.' },
      ja: { title: '', body: '{daysUntil}日後に予定があります。' },
      'zh-CN': { title: '', body: '{daysUntil}天后有日程。' },
      'zh-TW': { title: '', body: '{daysUntil}天後有行程。' },
      es: { title: '', body: 'Tienes un evento en {daysUntil} días.' },
      fr: { title: '', body: 'Vous avez un événement dans {daysUntil} jours.' },
      de: { title: '', body: 'Sie haben in {daysUntil} Tagen einen Termin.' },
      it: { title: '', body: 'Hai un evento tra {daysUntil} giorni.' },
      pt: { title: '', body: 'Você tem um evento em {daysUntil} dias.' },
    },
    fallback: {
      ko: { title: '', body: '가족 일정 알림이 있어요.' },
      en: { title: '', body: 'You have a family event reminder.' },
      ja: { title: '', body: '家族の予定のリマインダーです。' },
      'zh-CN': { title: '', body: '家庭日程提醒。' },
      'zh-TW': { title: '', body: '家庭行程提醒。' },
      es: { title: '', body: 'Tienes un recordatorio de evento familiar.' },
      fr: { title: '', body: 'Rappel d’événement familial.' },
      de: { title: '', body: 'Erinnerung an einen Familientermin.' },
      it: { title: '', body: 'Promemoria di un evento familiare.' },
      pt: { title: '', body: 'Lembrete de evento familiar.' },
    },
  };

  if (daysUntil === 0) return pickLangMsg(map.today, lang).body;
  if (daysUntil === 1) return pickLangMsg(map.tomorrow, lang).body;
  if (daysUntil > 1) return fill(pickLangMsg(map.later, lang).body, { daysUntil });
  return pickLangMsg(map.fallback, lang).body;
}

/** 한국어 제목·payload로 messageKey 추론 (호출부 점진 이전용) */
export function resolveNotificationMessageKey(input: {
  eventType: string;
  title?: string;
  payload?: Record<string, unknown> | null;
  messageKey?: string | null;
}): string {
  const fromPayload =
    typeof input.payload?.messageKey === 'string' ? input.payload.messageKey.trim() : '';
  const explicit = (input.messageKey || fromPayload || '').trim();
  if (explicit) return explicit;

  const eventType = String(input.eventType || '');
  const title = String(input.title || '');
  const payload = input.payload || {};

  if (eventType === 'CHAT_MESSAGE') {
    if (payload.chatMedia === 'photo' || title.includes('사진') || /photo/i.test(title)) {
      return 'CHAT_MESSAGE_PHOTO';
    }
    return 'CHAT_MESSAGE';
  }

  if (eventType === 'LOCATION_REQUEST') {
    const requestType = String(payload.requestType || '');
    if (requestType === 'come_here' || title.includes('일루와')) return 'LOCATION_COME_HERE';
    if (requestType === 'im_here' || title.includes('나여기') || /i.?m here/i.test(title)) {
      return 'LOCATION_IM_HERE';
    }
    return 'LOCATION_REQUEST';
  }

  if (eventType === 'LOCATION_RESPONSE') {
    if (
      payload.accepted === true ||
      payload.status === 'accepted' ||
      title.includes('승인') ||
      /approv/i.test(title)
    ) {
      return 'LOCATION_RESPONSE_ACCEPT';
    }
    return 'LOCATION_RESPONSE_REJECT';
  }

  if (eventType === 'GROUP_JOIN_RESOLVED') {
    if (payload.status === 'approved' || title.includes('승인') || /approv/i.test(title)) {
      return 'GROUP_JOIN_APPROVED';
    }
    return 'GROUP_JOIN_REJECTED';
  }

  if (eventType === 'PIGGY_OPEN_REQUEST') {
    if (title.includes('은행') || title.includes('🏦')) return 'PIGGY_BANK_WITHDRAW_REQUEST';
    return 'PIGGY_OPEN_REQUEST';
  }

  if (eventType === 'PIGGY_OPEN_RESOLVED') {
    const approved = title.includes('승인') || /approv/i.test(title);
    if (title.includes('은행') || title.includes('🏦')) {
      return approved ? 'PIGGY_BANK_WITHDRAW_APPROVED' : 'PIGGY_BANK_WITHDRAW_REJECTED';
    }
    return approved ? 'PIGGY_OPEN_APPROVED' : 'PIGGY_OPEN_REJECTED';
  }

  if (eventType === 'PIGGY_ACCOUNT_RESOLVED') {
    if (title.includes('승인') || /approv/i.test(title)) return 'PIGGY_ACCOUNT_APPROVED';
    return 'PIGGY_ACCOUNT_REJECTED';
  }

  if (eventType === 'PIGGY_DEPOSIT') {
    if (title.includes('은행') || title.includes('🏦')) return 'PIGGY_BANK_DEPOSIT';
    return 'PIGGY_DEPOSIT';
  }

  return eventType;
}

function collectParams(input: {
  title?: string;
  body?: string;
  payload?: Record<string, unknown> | null;
  messageParams?: NotificationMessageParams | null;
}): NotificationMessageParams {
  const payload = input.payload || {};
  const params: NotificationMessageParams = { ...(input.messageParams || {}) };

  const take = (key: string, ...aliases: string[]) => {
    if (params[key] != null && String(params[key]).trim() !== '') return;
    for (const alias of [key, ...aliases]) {
      const raw = payload[alias];
      if (raw != null && String(raw).trim() !== '') {
        params[key] = typeof raw === 'number' ? raw : String(raw);
        return;
      }
    }
  };

  take('name', 'requesterName', 'who', 'sharerName', 'actorName');
  take('plainTitle', 'eventTitle', 'taskTitle');
  take('tripTitle');
  take('summary');
  take('offsetMinutes');
  take('daysUntil');
  take('offsetDays');

  if (params.summary == null && input.body) params.summary = input.body;
  if (params.tripTitle == null && input.body) {
    const m = String(input.body).match(/:\s*(.+)$/);
    if (m) params.tripTitle = m[1].trim();
  }
  if (params.name == null && input.body) {
    const m = String(input.body).match(/^(.+?)님이/);
    if (m) params.name = m[1].trim();
  }
  if (params.plainTitle == null && input.title) {
    const cleaned = String(input.title)
      .replace(/^[⏰📅]\s*/, '')
      .trim();
    if (
      cleaned &&
      cleaned !== '마감된 가족 임무가 있습니다' &&
      cleaned !== '다가오는 가족 일정'
    ) {
      params.plainTitle = cleaned.slice(0, 60);
    }
  }

  return params;
}

export function localizeNotificationCopy(input: {
  eventType: string;
  lang: LangCode;
  title: string;
  body: string;
  payload?: Record<string, unknown> | null;
  messageKey?: string | null;
  messageParams?: NotificationMessageParams | null;
}): { title: string; body: string } {
  const key = resolveNotificationMessageKey(input);
  const params = collectParams(input);
  const lang = isValidLang(input.lang) ? input.lang : 'en';

  if (key === 'TASK_DUE_REMINDER') {
    const plain = typeof params.plainTitle === 'string' ? params.plainTitle.trim() : '';
    const title = plain
      ? `⏰ ${plain.slice(0, 60)}`
      : pickLangMsg(TASK_REMINDER_TITLE, lang).title;
    const offset = Number(params.offsetMinutes);
    const body =
      offset === 60
        ? pickLangMsg(TASK_REMINDER_BODY, lang).body
        : fill(pickLangMsg(TASK_REMINDER_BODY_MINUTES, lang).body, {
            offsetMinutes: Number.isFinite(offset) ? offset : params.offsetMinutes || '',
          });
    return { title, body };
  }

  if (key === 'CALENDAR_EVENT_REMINDER') {
    const plain = typeof params.plainTitle === 'string' ? params.plainTitle.trim() : '';
    const title = plain
      ? `📅 ${plain.slice(0, 60)}`
      : pickLangMsg(CALENDAR_REMINDER_TITLE, lang).title;
    const daysRaw = params.daysUntil ?? params.offsetDays;
    const daysUntil = typeof daysRaw === 'number' ? daysRaw : Number(daysRaw);
    return {
      title,
      body: calendarReminderBody(lang, Number.isFinite(daysUntil) ? daysUntil : -1),
    };
  }

  const template = STATIC[key];
  if (!template) {
    return { title: input.title, body: input.body };
  }

  const msg = pickLangMsg(template, lang);
  return {
    title: fill(msg.title, params),
    body: fill(msg.body, params),
  };
}

export async function loadPreferredLanguageMap(
  supabase: SupabaseClient,
  userIds: string[],
): Promise<Map<string, LangCode>> {
  const map = new Map<string, LangCode>();
  if (userIds.length === 0) return map;

  const { data } = await supabase
    .from('profiles')
    .select('id, preferred_language')
    .in('id', userIds);

  for (const row of data || []) {
    const id = String((row as { id: string }).id);
    const lang = String((row as { preferred_language?: string | null }).preferred_language || '');
    map.set(id, isValidLang(lang) ? lang : 'en');
  }

  for (const id of userIds) {
    if (!map.has(id)) map.set(id, 'en');
  }
  return map;
}
