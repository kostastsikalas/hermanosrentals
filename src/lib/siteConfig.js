// Shared site configuration stored in Supabase `payment_settings` under provider = 'site_config'
// Holds scooter display order and seasonal apartment pricing rules.

export const SITE_CONFIG_PROVIDER = 'site_config';

export const DEFAULT_SITE_CONFIG = {
  scooterOrder: [],
  seasonalRates: [],
  textOverrides: { en: {}, el: {} },
  scooterLicenses: {},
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
      textOverrides: {
        en: parsed.textOverrides?.en && typeof parsed.textOverrides.en === 'object' ? parsed.textOverrides.en : {},
        el: parsed.textOverrides?.el && typeof parsed.textOverrides.el === 'object' ? parsed.textOverrides.el : {},
      },
      scooterLicenses:
        parsed.scooterLicenses && typeof parsed.scooterLicenses === 'object' ? parsed.scooterLicenses : {},
    };
  } catch (err) {
    console.warn('Could not load site_config:', err);
    return DEFAULT_SITE_CONFIG;
  }
}

export function getScooterLicenseLabel(scooter, scooterLicenses = {}) {
  const custom = scooter?.id != null ? scooterLicenses[String(scooter.id)] : '';
  if (typeof custom === 'string' && custom.trim()) return custom.trim();
  const cc = Number(scooter?.cc || 0);
  if (cc > 0 && cc <= 50) return 'AM License';
  if (cc > 50 && cc <= 125) return 'A1 License';
  if (cc > 125 && cc <= 350) return 'A2 License';
  if (cc > 350) return 'A License';
  return 'A1 License';
}

function unflattenKeys(flatObj) {
  const result = {};
  for (const [dotKey, value] of Object.entries(flatObj || {})) {
    if (typeof value !== 'string' || !value.trim()) continue;
    const parts = dotKey.split('.');
    let cur = result;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
  }
  return result;
}

export function applyTextOverridesToI18n(i18n, textOverrides) {
  if (!i18n || !textOverrides) return;
  ['en', 'el'].forEach((lang) => {
    const nested = unflattenKeys(textOverrides[lang]);
    if (Object.keys(nested).length > 0) {
      i18n.addResourceBundle(lang, 'translation', nested, true, true);
    }
  });
  i18n.emit('languageChanged', i18n.language);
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
