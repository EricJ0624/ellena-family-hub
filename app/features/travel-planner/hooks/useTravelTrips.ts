/**
 * Travel Trips 데이터 로딩 훅
 */

'use client';

import { useState, useEffect, useCallback, useRef, useLayoutEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { waitForSupabaseSession } from '@/lib/supabase-session-ready';
import type { TravelTrip } from '../types';

const tripMemory = new Map<string, TravelTrip[]>();

function sameTripList(a: TravelTrip[], b: TravelTrip[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((trip, index) => trip.id === b[index]?.id);
}

interface UseTravelTripsProps {
  currentGroupId: string | null;
  isAuthenticated: boolean;
  /** false면 여행 위젯이 꺼진 상태로 보고 목록 API를 치지 않는다 */
  enabled?: boolean;
  errorMessage?: string;
}

export function useTravelTrips({ 
  currentGroupId, 
  isAuthenticated,
  enabled = true,
  errorMessage = 'Failed to load trips'
}: UseTravelTripsProps) {
  const [trips, setTrips] = useState<TravelTrip[]>(() =>
    currentGroupId ? (tripMemory.get(currentGroupId) ?? []) : [],
  );
  const [loading, setLoading] = useState(false);
  /**
   * 기존 여행 데이터 유무 추적 — 재조회 시 기존 목록을 보존하기 위해 ref로 관리.
   * 그룹/인증 변경 시 초기화해 새 그룹에서는 로딩 표시가 정상 동작.
   * tripMemory는 저금통 등 다른 화면을 다녀온 뒤에도 같은 그룹 목록을 먼저 그린다.
   */
  const tripsRef = useRef<TravelTrip[]>(trips);

  useLayoutEffect(() => {
    const next = currentGroupId ? (tripMemory.get(currentGroupId) ?? []) : [];
    tripsRef.current = next;
    setTrips((prev) => (sameTripList(prev, next) ? prev : next));
  }, [currentGroupId]);

  const loadTrips = useCallback(async () => {
    if (!currentGroupId) {
      setTrips([]);
      tripsRef.current = [];
      return;
    }
    // 인증 전에는 비우지 않는다. 같은 그룹 목록은 useLayoutEffect가 tripMemory로 이미 깐다.
    if (!isAuthenticated || !enabled) return;
    
    try {
      // 기존 데이터가 없을 때만 로딩 스피너 표시 — 재조회 시 기존 목록이 공백이 되는 것 방지
      if (tripsRef.current.length === 0) setLoading(true);

      const session = await waitForSupabaseSession(supabase);
      if (!session?.access_token) {
        // 세션 없으면 기존 데이터 유지 (표시 유지)
        setLoading(false);
        return;
      }
      
      const response = await fetch(`/api/v1/travel/trips?groupId=${currentGroupId}`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || errorMessage);
      
      const newTrips = Array.isArray(result.data) ? result.data : [];
      tripMemory.set(currentGroupId, newTrips);
      tripsRef.current = newTrips;
      setTrips(newTrips);
    } catch (error) {
      console.error('Failed to load travel trips:', error);
      // 오류 시 기존 데이터 유지 — 재조회 실패로 화면이 공백이 되는 것 방지
      // 첫 로드(기존 데이터 없음)일 때만 빈 배열로 설정
      if (tripsRef.current.length === 0) setTrips([]);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, currentGroupId, enabled, errorMessage]);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);

  return { trips, loading, reload: loadTrips };
}
