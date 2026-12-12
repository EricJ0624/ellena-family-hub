'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/ui/cn';
import { ALL_APP_IDS, APP_ID_LABELS, type AppId } from '@/lib/apps';
import type { LangCode } from '@/lib/language-fonts';
import { billingApiMessage, formatBillingTranslation, getBillingTranslation } from '@/lib/translations/billing';

type BetaStatusRow = {
  appId: AppId;
  betaCount: number;
  limit: number;
  betaPeriodEnabled: boolean;
};

type NoticeState = {
  loading: boolean;
  lastSentAt: string | null;
  result: string | null;
  error: string | null;
};

async function authHeaders(): Promise<HeadersInit | null> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) return null;
  return {
    Authorization: `Bearer ${session.access_token}`,
    'Content-Type': 'application/json',
  };
}

export function BetaStatusSection({ lang }: { lang: LangCode }) {
  const bt = (key: Parameters<typeof getBillingTranslation>[1]) => getBillingTranslation(lang, key);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<BetaStatusRow[]>([]);
  const [savingAppId, setSavingAppId] = useState<AppId | null>(null);
  const [error, setError] = useState<string | null>(null);
  // 앱별 안내 발송 상태
  const [noticeState, setNoticeState] = useState<Record<AppId, NoticeState>>(() =>
    Object.fromEntries(
      ALL_APP_IDS.map((id) => [id, { loading: false, lastSentAt: null, result: null, error: null }]),
    ) as Record<AppId, NoticeState>,
  );
  // 앱별 출시일 (YYYY-MM-DD)
  const [launchDates, setLaunchDates] = useState<Record<AppId, string>>(() =>
    Object.fromEntries(ALL_APP_IDS.map((id) => [id, ''])) as Record<AppId, string>,
  );

  const load = useCallback(async () => {
    const headers = await authHeaders();
    if (!headers) {
      setError(bt('beta_load_failed'));
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const [statusResponse, ...noticeResponses] = await Promise.all([
        fetch('/api/admin/billing/beta-status', { headers }),
        ...ALL_APP_IDS.map((appId) =>
          fetch(`/api/admin/billing/beta-notice?appId=${appId}`, { headers }),
        ),
      ]);
      const result = await statusResponse.json();
      if (!statusResponse.ok) throw new Error(billingApiMessage(lang, result, bt('beta_load_failed')));
      setRows(Array.isArray(result.data) ? result.data : []);

      // 각 앱 마지막 발송 시각 초기화
      const noticeResults = await Promise.all(noticeResponses.map((r) => r.json()));
      setNoticeState((prev) => {
        const next = { ...prev };
        ALL_APP_IDS.forEach((appId, i) => {
          next[appId] = {
            ...next[appId],
            lastSentAt: noticeResults[i]?.lastSentAt ?? null,
          };
        });
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : bt('beta_load_failed'));
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggle(row: BetaStatusRow) {
    const next = !row.betaPeriodEnabled;
    if (
      !next &&
      !window.confirm(
        formatBillingTranslation(lang, 'beta_confirm_off', { app: APP_ID_LABELS[row.appId] }),
      )
    ) {
      return;
    }
    const headers = await authHeaders();
    if (!headers) {
      setError(bt('login_required'));
      return;
    }
    setSavingAppId(row.appId);
    setError(null);
    try {
      const response = await fetch('/api/admin/billing/beta-status', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ appId: row.appId, enabled: next }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(billingApiMessage(lang, result, bt('beta_save_failed')));
      setRows((current) =>
        current.map((item) =>
          item.appId === row.appId ? { ...item, betaPeriodEnabled: next } : item,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : bt('beta_save_failed'));
    } finally {
      setSavingAppId(null);
    }
  }

  async function sendNotice(appId: AppId) {
    const launchDate = launchDates[appId]?.trim() ?? '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(launchDate)) {
      setNoticeState((prev) => ({
        ...prev,
        [appId]: {
          ...prev[appId],
          error: lang === 'ko' ? '출시일을 선택해 주세요.' : 'Please select a launch date.',
          result: null,
        },
      }));
      return;
    }

    const confirmMsg =
      lang === 'ko'
        ? `${APP_ID_LABELS[appId]} 베타 자격자 전원에게\n출시일 ${launchDate} 안내 이메일을 발송하시겠습니까?`
        : `Send launch notice (launch date: ${launchDate}) to all beta users of ${APP_ID_LABELS[appId]}?`;
    if (!window.confirm(confirmMsg)) return;

    const headers = await authHeaders();
    if (!headers) {
      setNoticeState((prev) => ({
        ...prev,
        [appId]: { ...prev[appId], error: bt('login_required') },
      }));
      return;
    }
    setNoticeState((prev) => ({
      ...prev,
      [appId]: { ...prev[appId], loading: true, result: null, error: null },
    }));
    try {
      const response = await fetch('/api/admin/billing/beta-notice', {
        method: 'POST',
        headers,
        body: JSON.stringify({ appId, launchDate }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? '발송에 실패했습니다.');
      }
      const parts: string[] = [];
      if (typeof result.ownerCount === 'number' && typeof result.memberCount === 'number') {
        parts.push(
          lang === 'ko'
            ? `소유자 ${result.ownerCount} / 멤버 ${result.memberCount}`
            : `owners ${result.ownerCount} / members ${result.memberCount}`,
        );
      }
      if (typeof result.adminPreviewCount === 'number' && result.adminPreviewCount > 0) {
        parts.push(
          lang === 'ko'
            ? `관리자 확인용 ${result.adminPreviewCount}`
            : `admin previews ${result.adminPreviewCount}`,
        );
      }
      const detail = parts.length > 0 ? ` (${parts.join(' / ')})` : '';
      const sentMsg =
        lang === 'ko'
          ? `발송 완료: ${result.sentCount}건${detail}${result.failedCount > 0 ? ` (실패 ${result.failedCount}건)` : ''}`
          : `Sent: ${result.sentCount}${detail}${result.failedCount > 0 ? ` (failed: ${result.failedCount})` : ''}`;
      setNoticeState((prev) => ({
        ...prev,
        [appId]: {
          loading: false,
          lastSentAt: new Date().toISOString(),
          result: sentMsg,
          error: null,
        },
      }));
    } catch (err) {
      setNoticeState((prev) => ({
        ...prev,
        [appId]: {
          ...prev[appId],
          loading: false,
          result: null,
          error: err instanceof Error ? err.message : '발송 오류',
        },
      }));
    }
  }

  return (
    <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
      <h3 className="mb-1 text-base font-semibold text-slate-800">{bt('beta_status_title')}</h3>
      <p className="mb-4 text-[13px] leading-5 text-slate-500">{bt('beta_status_hint')}</p>

      {loading ? (
        <div className="flex items-center text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {ALL_APP_IDS.map((appId) => {
            const row = rows.find((item) => item.appId === appId);
            const enabled = row?.betaPeriodEnabled !== false;
            const saving = savingAppId === appId;
            return (
              <li
                key={appId}
                className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-800">{APP_ID_LABELS[appId]}</div>
                    <div className="text-[13px] text-slate-600">
                      {formatBillingTranslation(lang, 'beta_count', {
                        count: row ? row.betaCount : 0,
                        limit: row?.limit ?? 100,
                      })}
                      {' · '}
                      {enabled ? bt('beta_on') : bt('beta_off')}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {/* 베타 ON/OFF 토글 */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      aria-label={formatBillingTranslation(lang, 'beta_switch_label', { app: APP_ID_LABELS[appId] })}
                      disabled={!row || saving}
                      onClick={() => row && void toggle(row)}
                      className={cn(
                        'relative h-7 w-12 shrink-0 cursor-pointer rounded-full border-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400/70',
                        enabled ? 'bg-emerald-500' : 'bg-slate-300',
                        (!row || saving) && 'cursor-not-allowed opacity-70',
                      )}
                    >
                      <span
                        className={cn(
                          'absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-[left]',
                          enabled ? 'left-5' : 'left-0.5',
                        )}
                      />
                    </button>
                    {/* 출시일 + 안내 발송 */}
                    <label className="flex items-center gap-1.5 text-[12px] font-medium text-slate-600">
                      {lang === 'ko' ? '출시일' : 'Launch'}
                      <input
                        type="date"
                        value={launchDates[appId]}
                        onChange={(e) =>
                          setLaunchDates((prev) => ({ ...prev, [appId]: e.target.value }))
                        }
                        disabled={noticeState[appId].loading}
                        className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[13px] text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400/70"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={noticeState[appId].loading}
                      onClick={() => void sendNotice(appId)}
                      title={
                        lang === 'ko'
                          ? `${APP_ID_LABELS[appId]} 베타 자격자 전원에게 출시 안내 발송`
                          : `Send launch notice to ${APP_ID_LABELS[appId]} beta users`
                      }
                      className={cn(
                        'flex cursor-pointer items-center gap-1.5 rounded-lg border border-purple-200 bg-white px-3 py-1.5 text-[13px] font-semibold text-purple-700 transition-colors hover:bg-purple-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400/70',
                        noticeState[appId].loading && 'cursor-not-allowed opacity-70',
                      )}
                    >
                      {noticeState[appId].loading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      {lang === 'ko' ? '안내 발송' : 'Send notice'}
                    </button>
                  </div>
                </div>
                {/* 발송 결과 / 마지막 발송 시각 */}
                {(noticeState[appId].result || noticeState[appId].lastSentAt || noticeState[appId].error) && (
                  <div className="text-[12px]">
                    {noticeState[appId].error && (
                      <span className="text-red-600">{noticeState[appId].error}</span>
                    )}
                    {noticeState[appId].result && (
                      <span className="text-emerald-600">{noticeState[appId].result}</span>
                    )}
                    {!noticeState[appId].result && !noticeState[appId].error && noticeState[appId].lastSentAt && (
                      <span className="text-slate-400">
                        {lang === 'ko' ? '마지막 발송:' : 'Last sent:'}{' '}
                        {new Date(noticeState[appId].lastSentAt!).toLocaleString()}
                      </span>
                    )}
                    {noticeState[appId].result && noticeState[appId].lastSentAt && (
                      <span className="ml-2 text-slate-400">
                        ({lang === 'ko' ? '방금 발송' : 'just now'})
                      </span>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
    </div>
  );
}
