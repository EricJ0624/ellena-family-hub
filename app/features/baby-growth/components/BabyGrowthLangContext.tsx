'use client';

import React, { createContext, useContext, useMemo } from 'react';
import type { LangCode } from '@/lib/language-fonts';
import {
  getBabyGrowthUi,
  langToLocale,
  type BabyGrowthUi,
} from '@/lib/translations/baby-growth-ui';

type BabyGrowthLangValue = {
  lang: LangCode;
  ui: BabyGrowthUi;
  locale: string;
};

const BabyGrowthLangContext = createContext<BabyGrowthLangValue>({
  lang: 'ko',
  ui: getBabyGrowthUi('ko'),
  locale: 'ko-KR',
});

export function BabyGrowthLangProvider({
  lang,
  children,
}: {
  lang: LangCode;
  children: React.ReactNode;
}) {
  const value = useMemo(
    () => ({ lang, ui: getBabyGrowthUi(lang), locale: langToLocale(lang) }),
    [lang],
  );
  return (
    <BabyGrowthLangContext.Provider value={value}>
      {children}
    </BabyGrowthLangContext.Provider>
  );
}

export function useBabyGrowthUi(): BabyGrowthLangValue {
  return useContext(BabyGrowthLangContext);
}
