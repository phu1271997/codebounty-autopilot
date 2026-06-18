export function useBounties() {
  return {
    isLoading: false,
    error: null as string | null,
    bounties: [],
  };
}
