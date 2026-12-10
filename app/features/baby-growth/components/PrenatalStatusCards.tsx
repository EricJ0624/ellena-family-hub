'use client';

import React from 'react';
import type { PrenatalLog, PrenatalLogType } from '../types';
import type { BabyGrowthTranslations } from '@/lib/translations/baby-growth';
import { formatTimeAgo } from '../utils/age-calculator';
import { useBabyGrowthUi } from './BabyGrowthLangContext';
import { localizeFetalSizeForWeek, localizeFetalSizeLabel } from '@/lib/translations/baby-growth-ui';

interface PrenatalStatusCardsProps {
  /** PrenatalQuickLogModal(태아크기)와 동일 주수 전달용 */
  weeksPregnant: number;
  logs: PrenatalLog[];
  t: BabyGrowthTranslations;
  onCardClick: (logType: PrenatalLogType) => void;
  fillHeight?: boolean;
}

function latestOf(logs: PrenatalLog[], type: PrenatalLogType): PrenatalLog | null {
  return logs.find((l) => l.log_type === type) ?? null;
}

export function PrenatalStatusCards({
  weeksPregnant,
  logs,
  t,
  onCardClick,
  fillHeight = false,
}: PrenatalStatusCardsProps) {
  const { lang } = useBabyGrowthUi();
  const weight = latestOf(logs, 'maternal_weight');
  const bp = latestOf(logs, 'blood_pressure');
  const checkup = latestOf(logs, 'checkup_note');
  const kicks = latestOf(logs, 'fetal_movement');
  const fetalSizeLog = latestOf(logs, 'fetal_size');

  const checkupDate = checkup
    ? (checkup.checkup_at ?? formatTimeAgo(checkup.logged_at, t))
    : null;
  const storedSize = fetalSizeLog?.fetal_size_label?.trim();
  const sizeLabel =
    (storedSize ? localizeFetalSizeLabel(storedSize, lang) : null) ||
    (weeksPregnant > 0 ? localizeFetalSizeForWeek(weeksPregnant, lang) : null);
  const fetalGrowthBits = [
    weeksPregnant > 0 && sizeLabel
      ? t.prenatal_fetal_size_value
          .replace('{weeks}', String(weeksPregnant))
          .replace('{size}', sizeLabel)
      : sizeLabel,
    checkup?.fetal_weight_est_g != null
      ? `${checkup.fetal_weight_est_g}g`
      : null,
    checkup?.fundal_height_cm != null ? `${checkup.fundal_height_cm}cm` : null,
  ].filter(Boolean) as string[];

  const maternalBits: string[] = [];
  if (weight?.weight_kg != null) maternalBits.push(`${weight.weight_kg}kg`);
  if (bp?.systolic != null) maternalBits.push(`${bp.systolic}/${bp.diastolic ?? '-'}`);
  const maternalAgo =
    weight && bp
      ? formatTimeAgo(
          new Date(weight.logged_at) >= new Date(bp.logged_at) ? weight.logged_at : bp.logged_at,
          t,
        )
      : weight
        ? formatTimeAgo(weight.logged_at, t)
        : bp
          ? formatTimeAgo(bp.logged_at, t)
          : null;
  const maternalValue =
    maternalBits.length > 0
      ? `${maternalBits.join(' · ')}${maternalAgo ? ` · ${maternalAgo}` : ''}`
      : null;

  const cards: Array<{
    key: PrenatalLogType;
    emoji: string;
    label: string;
    value: string | null;
  }> = [
    {
      key: 'checkup_note',
      emoji: '🏥',
      label: t.prenatal_card_checkup,
      value: checkup ? (checkupDate ?? checkup.next_checkup_at ?? checkup.hospital_name ?? null) : null,
    },
    {
      key: 'fetal_movement',
      emoji: '🦶',
      label: t.prenatal_card_kicks,
      value: kicks?.kick_count != null
        ? `${kicks.kick_count}${kicks.kick_duration_min != null ? ` / ${kicks.kick_duration_min}min` : ''} · ${formatTimeAgo(kicks.logged_at, t)}`
        : kicks
          ? formatTimeAgo(kicks.logged_at, t)
          : null,
    },
    {
      key: 'fetal_size',
      emoji: '🍈',
      label: t.prenatal_card_fetal_size,
      value: fetalGrowthBits.length > 0 ? fetalGrowthBits.join(' · ') : null,
    },
    {
      key: 'maternal_weight',
      emoji: '⚖️',
      label: t.prenatal_card_maternal,
      value: maternalValue,
    },
  ];

  return (
    <div className={`relative w-full overflow-visible ${fillHeight ? 'h-full min-h-full' : ''}`}>
      <div
        className={
          fillHeight
            ? 'relative z-[1] grid h-full min-h-full grid-cols-2 grid-rows-[minmax(min-content,1fr)_minmax(min-content,1fr)] gap-1.5'
            : 'relative z-[1] grid grid-cols-2 gap-2'
        }
      >
        {cards.map((card) => (
          <button
            key={card.key}
            type="button"
            onClick={() => onCardClick(card.key)}
            className={
              fillHeight
                ? 'group relative flex h-full min-h-min cursor-pointer flex-col overflow-visible rounded-2xl border border-white/90 bg-white/70 p-2 text-left shadow-sm'
                : 'group relative flex min-h-[6.5rem] cursor-pointer flex-col overflow-visible rounded-2xl border border-white/90 bg-white/70 p-2.5 text-left shadow-sm'
            }
          >
            <div className="flex items-center gap-1.5">
              <span className="text-base leading-none">{card.emoji}</span>
              <span className="truncate text-xs font-medium text-gray-500">{card.label}</span>
            </div>
            {card.key === 'checkup_note' && checkup ? (
              <div
                className={`mt-1 leading-normal ${
                  card.value ? 'text-gray-800' : 'text-gray-400'
                }`}
              >
                {checkup.next_checkup_at ? (
                  <span className="block text-xs font-semibold">
                    <span className="block">{t.prenatal_next_checkup}</span>
                    <span className="block whitespace-nowrap text-[10px] font-medium">{checkup.next_checkup_at}</span>
                  </span>
                ) : null}
                {checkupDate ? (
                  <span className="block text-xs font-semibold">
                    <span className="block">{t.prenatal_checkup_at}</span>
                    <span className="block whitespace-nowrap text-[10px] font-medium">{checkupDate}</span>
                  </span>
                ) : null}
                {checkup.hospital_name ? (
                  <span className="block truncate text-xs font-semibold">{checkup.hospital_name}</span>
                ) : null}
              </div>
            ) : (
              <p
                className={`mt-1 line-clamp-3 text-xs font-semibold leading-normal ${
                  card.value ? 'text-gray-800' : 'text-gray-400'
                }`}
              >
                {card.value ?? t.no_record}
              </p>
            )}
            <span className="mt-auto inline-block shrink-0 pt-0.5 text-[10px] font-medium text-pink-400">
              {t.record_now} +
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
