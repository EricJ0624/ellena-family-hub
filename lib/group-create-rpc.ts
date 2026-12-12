/** create_group RPC 에러 종류 */
export type GroupCreateRpcError = 'GROUP_CREATE_BURST' | 'GROUP_BETA_LIMIT';

/** create_group RPC 에러 메시지 파싱 */
export function messageFromGroupCreateRpcError(
  raw: string | null | undefined,
): GroupCreateRpcError | null {
  const text = String(raw || '');
  if (text.includes('GROUP_BETA_LIMIT')) return 'GROUP_BETA_LIMIT';
  if (text.includes('GROUP_CREATE_BURST')) return 'GROUP_CREATE_BURST';
  return null;
}
