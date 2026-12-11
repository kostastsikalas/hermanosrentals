// Shared site configuration stored in Supabase `payment_settings` under provider = 'site_config'
// Holds scooter display order and seasonal apartment pricing rules.

export const SITE_CONFIG_PROVIDER = 'site_config';

export const DEFAULT_SITE_CONFIG = {
  scooterOrder: [],
  seasonalRates: [],
};

export async function fetchSiteConfig(supabase) {
  if (!supabase) return DEFAULT_SITE_CONFIG;
  try {
    const { data, error } = await supabase
      .from('payment_settings')
      .select('api_key')
      .eq('provider', SITE_CONFIG_PROVIDER)
      .maybeSingle();

    if (error || !data?.api_key) return DEFAULT_SITE_CONFIG;
    const parsed = JSON.parse(data.api_key);
    return {
      scooterOrder: Array.isArray(parsed.scooterOrder) ? parsed.scooterOrder : [],
      seasonalRates: Array.isArray(parsed.seasonalRates) ? parsed.seasonalRates : [],
    };
  } catch (err) {
    console.warn('Could not load site_config:', err);
    return DEFAULT_SITE_CONFIG;
  }
}

export async function saveSiteConfig(supabase, partialConfig) {
  const current = await fetchSiteConfig(supabase);
  const next = {
    ...current,
    ...partialConfig,
  };

  const { error } = await supabase
    .from('payment_settings')
    .upsert(
      {
        provider: SITE_CONFIG_PROVIDER,
        environment: 'live',
        api_key: JSON.stringify(next),
        is_connected: false,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'provider' }
    );

  if (error) throw error;
  return next;
}

export function sortScootersByOrder(scooters = [], scooterOrder = []) {
  if (!Array.isArray(scooters) || scooters.length === 0) return [];
  if (!Array.isArray(scooterOrder) || scooterOrder.length === 0) {
    return [...scooters].sort((a, b) => Number(a.id) - Number(b.id));
  }

  const orderMap = new Map(scooterOrder.map((id, idx) => [String(id), idx]));
  return [...scooters].sort((a, b) => {
    const idxA = orderMap.has(String(a.id)) ? orderMap.get(String(a.id)) : Number.MAX_SAFE_INTEGER;
    const idxB = orderMap.has(String(b.id)) ? orderMap.get(String(b.id)) : Number.MAX_SAFE_INTEGER;
    if (idxA !== idxB) return idxA - idxB;
    return Number(a.id) - Number(b.id);
  });
}
