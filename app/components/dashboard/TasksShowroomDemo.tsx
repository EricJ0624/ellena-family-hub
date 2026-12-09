'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { getCommonTranslation } from '@/lib/translations/common';
import { getDashboardTranslation } from '@/lib/translations/dashboard';
import type { LangCode } from '@/lib/language-fonts';
import { getFamilyRoleLabel } from '@/lib/translations/memberManagement';
import { getWidgetPreviewTranslation } from '@/lib/translations/widgetPreview';

const FOCUS = 'outline outline-2 outline-offset-2 outline-white';

function TypedField({
  text,
  placeholder,
  className = 'chalkboard-form-input',
  ms = 70,
}: {
  text: string;
  placeholder: string;
  className?: string;
  ms?: number;
}) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    setCount(0);
    const id = window.setInterval(() => {
      setCount((n) => (n >= text.length ? n : n + 1));
    }, ms);
    return () => window.clearInterval(id);
  }, [text, ms]);

  return (
    <input
      readOnly
      tabIndex={-1}
      className={className}
      value={text.slice(0, count)}
      placeholder={placeholder}
    />
  );
}

function ChalkTextureDefs() {
  return (
    <svg aria-hidden="true" focusable="false" width={0} height={0} className="pointer-events-none absolute overflow-hidden">
      <defs>
        <filter
          id="chalkboard-chalk-texture"
          x="-20%"
          y="-30%"
          width="140%"
          height="160%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence type="fractalNoise" baseFrequency="1.05" numOctaves="3" seed="5" stitchTiles="stitch" result="noise" />
          <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -0.85 1.08" result="dustAlpha" />
          <feComposite in="SourceGraphic" in2="dustAlpha" operator="in" result="dusty" />
          <feDisplacementMap in="dusty" in2="noise" scale="1.15" xChannelSelector="R" yChannelSelector="G" result="rough" />
          <feGaussianBlur in="rough" stdDeviation="0.18" />
        </filter>
      </defs>
    </svg>
  );
}

function DeleteConfirmFlash({ lang }: { lang: LangCode }) {
  const [open, setOpen] = useState(true);

  useEffect(() => {
    const id = window.setTimeout(() => setOpen(false), 1500);
    return () => window.clearTimeout(id);
  }, []);

  if (!open) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-10 flex items-center justify-center bg-slate-950/30 p-4"
    >
      <div className="w-full max-w-xs rounded-2xl bg-white/95 px-4 py-3 text-slate-900 shadow-xl">
        <p className="m-0 text-sm font-semibold">{getCommonTranslation(lang, 'delete_confirm')}</p>
        <div className="mt-3 flex justify-end gap-4">
          <span className="text-sm font-semibold text-sky-700">{getCommonTranslation(lang, 'cancel')}</span>
          <span className="text-sm font-semibold text-sky-700">{getCommonTranslation(lang, 'confirm')}</span>
        </div>
      </div>
    </motion.div>
  );
}

type RowFocus = 'check' | 'assignee' | 'claim' | 'delete' | null;

function focusForStep(step: number): RowFocus {
  if (step === 3) return 'claim';
  if (step === 4) return 'assignee';
  if (step === 5) return 'check';
  if (step === 6) return 'delete';
  return null;
}

/** 한국어 기존 연출 — 추가 → 담당 → 맡기 → 체크 → 삭제 확인 */
function TasksShowroomDemoKo({ lang, step }: { lang: LangCode; step: number }) {
  const dt = (key: Parameters<typeof getDashboardTranslation>[1]) => getDashboardTranslation(lang, key);
  const wp = (key: Parameters<typeof getWidgetPreviewTranslation>[1]) =>
    getWidgetPreviewTranslation(lang, key);
  const mom = getFamilyRoleLabel(lang, 'mom');
  const dad = getFamilyRoleLabel(lang, 'dad');
  const anyone = getCommonTranslation(lang, 'anyone');
  const newTask = wp('preview_task_2');
  const claimLabel = '내가 할게요';
  const scene = step === 1 || step === 2 ? 'form' : 'board';
  const showNew = step >= 3;
  const claimed = step >= 4;
  const done = step >= 5;

  const rows = [
    ...(showNew
      ? [
          {
            text: newTask,
            assignee: claimed ? mom : anyone,
            claim: !claimed,
            done,
            focus: focusForStep(step),
          },
        ]
      : []),
    { text: wp('preview_task_1'), assignee: mom, claim: false, done: false, focus: null as RowFocus },
    { text: wp('preview_task_4'), assignee: dad, claim: false, done: false, focus: null as RowFocus },
  ];

  return (
    <div className="relative flex w-full items-center justify-center">
      <ChalkTextureDefs />
      <AnimatePresence mode="wait">
        {scene === 'form' ? (
          <motion.div
            key="form"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="mx-auto w-[min(100%,15rem)] [aspect-ratio:467/558]"
          >
            <div className="chalkboard-modal-frame !h-full !w-full !max-h-none !max-w-none">
              <div className="chalkboard-modal-container">
                <h2 className="chalkboard-modal-heading">{dt('todo_modal_title')}</h2>
                <div className="chalkboard-modal-form">
                  <div className={`chalkboard-modal-field chalkboard-modal-field--what ${step === 1 ? FOCUS : ''}`}>
                    <label className="chalkboard-modal-field-label">{dt('todo_what_label')}</label>
                    {step === 1 ? (
                      <TypedField text={newTask} placeholder={dt('todo_what_placeholder')} ms={90} />
                    ) : (
                      <input
                        readOnly
                        tabIndex={-1}
                        className="chalkboard-form-input"
                        value={newTask}
                        placeholder={dt('todo_what_placeholder')}
                      />
                    )}
                  </div>
                  <div className="chalkboard-modal-field chalkboard-modal-field--who">
                    <label className="chalkboard-modal-field-label">{dt('todo_who_label')}</label>
                    <select
                      className="chalkboard-form-input"
                      value={step >= 2 ? 'mom' : ''}
                      onChange={() => {}}
                      tabIndex={-1}
                    >
                      <option value="">{dt('todo_who_placeholder')}</option>
                      <option value="mom">{mom}</option>
                    </select>
                  </div>
                </div>
                <div className="chalkboard-modal-actions">
                  <span className="chalkboard-btn-secondary">{getCommonTranslation(lang, 'cancel')}</span>
                  <span className={`chalkboard-btn-primary ${step === 2 ? FOCUS : ''}`}>{dt('todo_register_btn')}</span>
                </div>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="board"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="relative w-full"
          >
            <div className="chalkboard-frame flex w-full flex-col">
              <section className="chalkboard-container flex min-h-[13rem] flex-col">
                <div className="chalkboard-top-bar">
                  <h3 className="chalkboard-title chalkboard-title--sr-only">{dt('todo_section_title')}</h3>
                  <div className="chalkboard-top-actions">
                    <span className={`chalkboard-btn-add ${step === 0 ? FOCUS : ''}`}>{dt('todo_add_btn')}</span>
                  </div>
                </div>
                <div className="todo-list">
                  {rows.map((row) => (
                    <div key={row.text} className="todo-item">
                      <div className="todo-content">
                        <div
                          className={`todo-checkbox${row.done ? ' todo-checkbox-checked' : ''} ${
                            row.focus === 'check' ? FOCUS : ''
                          }`}
                        >
                          {row.done ? (
                            <svg className="todo-checkmark" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                            </svg>
                          ) : null}
                        </div>
                        <div className="todo-text-wrapper">
                          <span className={`todo-text${row.done ? ' todo-text-done' : ''}`}>{row.text}</span>
                          <span className={`todo-assignee ${row.focus === 'assignee' ? FOCUS : ''}`}>{row.assignee}</span>
                        </div>
                      </div>
                      {row.claim ? (
                        <span className={`chalkboard-btn-claim ${row.focus === 'claim' ? FOCUS : ''}`}>{claimLabel}</span>
                      ) : null}
                      <span className={`chalkboard-btn-delete ${row.focus === 'delete' ? FOCUS : ''}`} aria-hidden>
                        <svg className="chalkboard-icon-delete" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
            <AnimatePresence>
              {step === 6 ? <DeleteConfirmFlash key="delete-confirm" lang={lang} /> : null}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const EN_DEMO = {
  welcome: 'Welcome to Hearth Family',
  grocery: 'Grocery Shopping',
  assignee: 'Big Tummy - Dad',
  /** step 2(빈 목록) 후 step 3에서 이미 추가된 항목 */
  draftReady: ['Apple * 2', 'Beef'] as const,
  draftTyping: 'Noodle',
  /** 스크롤이 보이도록 항목을 넉넉히 */
  checklist: [
    { text: 'Milk', done: false },
    { text: 'Eggs', done: false },
    { text: 'Bread', done: false },
    { text: 'Rice', done: false },
    { text: 'Pepper', done: false },
    { text: 'Apple * 2', done: true },
    { text: 'Butter', done: false },
    { text: 'Cheese', done: false },
    { text: 'Yogurt', done: false },
  ] as const,
};

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/** 영어 체크리스트: 목록을 아래→위로 스크롤 */
function EnChecklistScrollList({
  items,
}: {
  items: readonly { text: string; done: boolean }[];
}) {
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    let cancelled = false;
    let raf = 0;
    let t1 = 0;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const animateScroll = (from: number, to: number, durationMs: number, then?: () => void) => {
      const start = performance.now();
      const tick = (now: number) => {
        if (cancelled) return;
        const p = Math.min(1, (now - start) / durationMs);
        el.scrollTop = from + (to - from) * easeInOut(p);
        if (p < 1) raf = requestAnimationFrame(tick);
        else then?.();
      };
      raf = requestAnimationFrame(tick);
    };

    el.scrollTop = 0;
    if (prefersReduced) return;

    const maxScroll = () => Math.max(0, el.scrollHeight - el.clientHeight);
    const t0 = window.setTimeout(() => {
      const max = maxScroll();
      if (max <= 0) return;
      animateScroll(0, max, 950, () => {
        t1 = window.setTimeout(() => {
          if (cancelled) return;
          animateScroll(el.scrollTop, 0, 950);
        }, 280);
      });
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(t0);
      window.clearTimeout(t1);
      cancelAnimationFrame(raf);
    };
  }, [items]);

  return (
    <ul
      ref={listRef}
      className="chalkboard-desk-list max-h-[7.5rem] !gap-1 overflow-y-auto overscroll-contain !py-0 pr-0.5 [&_.chalkboard-desk-item]:!gap-1.5 [&_.chalkboard-desk-item]:!py-0.5 [&_.desk-text]:!py-0"
    >
      {items.map((item) => (
        <li key={item.text} className="chalkboard-desk-item">
          <span
            className={`todo-checkbox${item.done ? ' todo-checkbox-checked' : ''} ${
              item.done ? FOCUS : ''
            }`}
            aria-hidden
          >
            {item.done ? (
              <svg className="todo-checkmark" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            ) : null}
          </span>
          <span className={`desk-text${item.done ? ' is-done' : ''}`}>{item.text}</span>
        </li>
      ))}
    </ul>
  );
}

type EnScene = 'board' | 'form' | 'composer' | 'checklist';

function enSceneForStep(step: number): EnScene {
  if (step === 1) return 'form';
  if (step === 2 || step === 3) return 'composer';
  if (step === 4) return 'checklist';
  return 'board';
}

/**
 * 영어 영상 기준 연출:
 * 보드 → 추가(이름+자주쓰는 리스트) → Add list 작성 → 체크리스트 → 보드 진행/완료
 */
function TasksShowroomDemoEn({ lang, step }: { lang: LangCode; step: number }) {
  const dt = (key: Parameters<typeof getDashboardTranslation>[1]) => getDashboardTranslation(lang, key);
  const closeLabel = getCommonTranslation(lang, 'close');
  const scene = enSceneForStep(step);
  const showGrocery = step >= 5;
  const groceryDone = step >= 6;
  const composerItems = step >= 3 ? EN_DEMO.draftReady : [];
  const composerCompact = step === 3;

  return (
    <div className="relative flex w-full items-center justify-center">
      <ChalkTextureDefs />
      <AnimatePresence mode="wait">
        {scene === 'form' ? (
          <motion.div
            key="form"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="mx-auto w-[min(100%,15rem)] [aspect-ratio:467/558]"
          >
            <div className="chalkboard-modal-frame chalkboard-modal-frame--stack !h-full !w-full !max-h-none !max-w-none">
              <div className="chalkboard-modal-container">
                <div className="chalkboard-modal-stack">
                  <h2 className="chalkboard-modal-heading chalkboard-modal-heading--in-stack">{dt('todo_modal_title')}</h2>
                  <div className="chalkboard-modal-stack-body">
                    {/* 영상: 상단 Name 필드에 Grocery Shopping 타이핑 */}
                    <div className={`chalkboard-modal-field ${FOCUS}`}>
                      <TypedField
                        text={EN_DEMO.grocery}
                        placeholder={dt('todo_who_placeholder')}
                        ms={55}
                      />
                    </div>
                  </div>
                  <div className="chalkboard-modal-field chalkboard-modal-field--template chalkboard-modal-field--template-footer">
                    <label className="chalkboard-modal-field-label">{dt('subtask_load_list')}</label>
                    <div className="chalkboard-template-row">
                      <select className="chalkboard-form-input" value="" onChange={() => {}} tabIndex={-1}>
                        <option value="">—</option>
                      </select>
                      <span className="chalkboard-btn-secondary chalkboard-template-add-btn">
                        {dt('subtask_template_delete')}
                      </span>
                      <span className={`chalkboard-btn-secondary chalkboard-template-add-btn ${FOCUS}`}>
                        {dt('subtask_add_list_btn')}
                      </span>
                    </div>
                  </div>
                  <div className="chalkboard-modal-actions chalkboard-modal-actions--in-stack">
                    <span className="chalkboard-btn-secondary">{getCommonTranslation(lang, 'cancel')}</span>
                    <span className="chalkboard-btn-primary">{dt('todo_register_btn')}</span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        ) : null}

        {scene === 'composer' ? (
          <motion.div
            key="composer"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="mx-auto w-[min(100%,15rem)] [aspect-ratio:467/558]"
          >
            <div className="chalkboard-modal-frame chalkboard-modal-frame--stack chalkboard-modal-frame--desk !h-full !w-full !max-h-none !max-w-none">
              <div className="chalkboard-modal-container">
                <div
                  className={`chalkboard-modal-stack chalkboard-modal-stack--desk ${
                    composerCompact
                      ? 'origin-top scale-[0.86] [&_.chalkboard-desk-input]:min-h-0 [&_.chalkboard-desk-input]:py-1 [&_.chalkboard-desk-input]:text-[0.65rem] [&_.chalkboard-desk-btn]:min-h-0 [&_.chalkboard-desk-btn]:px-1.5 [&_.chalkboard-desk-btn]:py-1 [&_.chalkboard-desk-btn]:text-[0.65rem] [&_.desk-text]:text-[0.7rem] [&_.chalkboard-desk-empty]:text-[0.7rem] [&_.chalkboard-modal-heading--desk]:text-[0.85rem]'
                      : ''
                  }`}
                >
                  <h2 className="chalkboard-modal-heading chalkboard-modal-heading--in-stack chalkboard-modal-heading--desk">
                    {dt('subtask_composer_title')}
                  </h2>
                  <div className="chalkboard-desk-body">
                    {composerItems.length === 0 ? (
                      <p className="chalkboard-desk-empty">{dt('subtask_empty')}</p>
                    ) : (
                      <ul className="chalkboard-desk-list">
                        {composerItems.map((text) => (
                          <li key={text} className="chalkboard-desk-item">
                            <span className="desk-text">{text}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div
                      className={`chalkboard-desk-secondary ${
                        step === 2 || step === 3 ? FOCUS : ''
                      }`}
                    >
                      {step === 2 ? (
                        <TypedField
                          text="Apple"
                          placeholder={dt('subtask_add_placeholder')}
                          className="chalkboard-desk-input"
                          ms={90}
                        />
                      ) : step === 3 ? (
                        <TypedField
                          text={EN_DEMO.draftTyping}
                          placeholder={dt('subtask_add_placeholder')}
                          className="chalkboard-desk-input"
                          ms={85}
                        />
                      ) : (
                        <input
                          readOnly
                          tabIndex={-1}
                          className="chalkboard-desk-input"
                          value=""
                          placeholder={dt('subtask_add_placeholder')}
                        />
                      )}
                      <span className="chalkboard-desk-btn">{dt('subtask_add_btn')}</span>
                    </div>
                    <div className="chalkboard-desk-secondary">
                      <input
                        readOnly
                        tabIndex={-1}
                        className="chalkboard-desk-input"
                        value=""
                        placeholder={dt('subtask_template_name_placeholder')}
                      />
                      <span className="chalkboard-desk-btn chalkboard-desk-btn--ghost">{dt('subtask_save_list')}</span>
                    </div>
                  </div>
                  <div className="chalkboard-desk-actions">
                    <span className="chalkboard-desk-btn chalkboard-desk-btn--ghost">{closeLabel}</span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        ) : null}

        {scene === 'checklist' ? (
          <motion.div
            key="checklist"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="mx-auto w-[min(100%,15rem)] [aspect-ratio:467/558]"
          >
            <div className="chalkboard-modal-frame chalkboard-modal-frame--stack chalkboard-modal-frame--desk !h-full !w-full !max-h-none !max-w-none">
              <div className="chalkboard-modal-container">
                <div className="chalkboard-modal-stack chalkboard-modal-stack--desk">
                  <h2 className="chalkboard-modal-heading chalkboard-modal-heading--in-stack chalkboard-modal-heading--desk">
                    {dt('subtask_desk_title')} — {EN_DEMO.grocery}
                  </h2>
                  <div className="chalkboard-desk-body">
                    <EnChecklistScrollList items={EN_DEMO.checklist} />
                  </div>
                  <div className="chalkboard-desk-actions">
                    <span className={`chalkboard-desk-btn chalkboard-desk-btn--ghost ${FOCUS}`}>{closeLabel}</span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        ) : null}

        {scene === 'board' ? (
          <motion.div
            key="board"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="relative w-full"
          >
            <div className="chalkboard-frame flex w-full flex-col">
              <section className="chalkboard-container flex min-h-[13rem] flex-col">
                <div className="chalkboard-top-bar">
                  <h3 className="chalkboard-title chalkboard-title--sr-only">{dt('todo_section_title')}</h3>
                  <div className="chalkboard-top-actions">
                    <span className={`chalkboard-btn-add ${step === 0 ? FOCUS : ''}`}>{dt('todo_add_btn')}</span>
                  </div>
                </div>
                <div className="todo-list">
                  {showGrocery ? (
                    <div className="todo-item">
                      <div className="todo-content">
                        <div
                          className={`todo-checkbox${groceryDone ? ' todo-checkbox-checked' : ''} ${
                            step === 6 ? FOCUS : ''
                          }`}
                        >
                          {groceryDone ? (
                            <svg className="todo-checkmark" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                            </svg>
                          ) : null}
                        </div>
                        <div className="todo-text-wrapper">
                          <div className="min-w-0 flex-1">
                            <span className={`todo-text${groceryDone ? ' todo-text-done' : ''}`}>{EN_DEMO.grocery}</span>
                            <span className="todo-assignee block">1/5</span>
                          </div>
                          <span className={`chalkboard-btn-claim shrink-0 ${step === 5 ? FOCUS : ''}`}>
                            {dt('todo_list_btn')}
                          </span>
                          <span className="todo-assignee">👨 {EN_DEMO.assignee}</span>
                        </div>
                      </div>
                    </div>
                  ) : null}
                  <div className="todo-item">
                    <div className="todo-content">
                      <div className="todo-checkbox" />
                      <div className="todo-text-wrapper">
                        <div className="min-w-0 flex-1">
                          <span className="todo-text">{EN_DEMO.welcome}</span>
                        </div>
                        <span className="chalkboard-btn-claim shrink-0">{dt('todo_list_btn')}</span>
                        <span className="todo-assignee">👨 {EN_DEMO.assignee}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/**
 * 할 일 쇼룸 미리보기.
 * - 한국어: 기존 맡기/삭제 연출 유지
 * - 그 외(영어 등): 업로드 영상 기준 리스트/체크리스트 연출
 */
export function TasksShowroomDemo({ lang, step }: { lang: LangCode; step: number }) {
  if (lang === 'ko') {
    return <TasksShowroomDemoKo lang={lang} step={step} />;
  }
  return <TasksShowroomDemoEn lang={lang} step={step} />;
}
