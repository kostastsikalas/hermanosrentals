import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../lib/supabase';
import { fetchSiteConfig, saveSiteConfig, applyTextOverridesToI18n } from '../../lib/siteConfig';
import translationEN from '../../locales/en/translation.json';
import translationEL from '../../locales/el/translation.json';
import { Save, Loader2, CheckCircle2, Type, RotateCcw } from 'lucide-react';

const EDITABLE_SECTIONS = [
  {
    group: 'Σελίδα Σκούτερ (Scooters Page)',
    fields: [
      { key: 'scootersPage.title', label: 'Τίτλος Σελίδας (π.χ. Our Scooter Fleet)' },
      { key: 'scootersPage.subtitle', label: 'Υπότιτλος Σελίδας', multiline: true },
    ],
  },
  {
    group: 'Σελίδα Διαμερισμάτων (Apartments Page)',
    fields: [
      { key: 'apartmentsPage.title', label: 'Τίτλος Σελίδας' },
      { key: 'apartmentsPage.subtitle', label: 'Υπότιτλος Σελίδας', multiline: true },
    ],
  },
  {
    group: 'Αρχική Σελίδα (Home Page)',
    fields: [
      { key: 'hero.title', label: 'Κεντρικός Τίτλος (Hero Title)' },
      { key: 'hero.subtitle', label: 'Κεντρικός Υπότιτλος (Hero Subtitle)' },
      { key: 'hero.scooters.title', label: 'Τίτλος Κάρτας Σκούτερ' },
      { key: 'hero.scooters.desc', label: 'Περιγραφή Κάρτας Σκούτερ', multiline: true },
      { key: 'hero.apartments.title', label: 'Τίτλος Κάρτας Διαμερισμάτων' },
      { key: 'hero.apartments.desc', label: 'Περιγραφή Κάρτας Διαμερισμάτων', multiline: true },
    ],
  },
  {
    group: 'Σελίδα Κράτησης (Booking Page)',
    fields: [
      { key: 'bookingPage.title', label: 'Τίτλος Σελίδας' },
      { key: 'bookingPage.subtitle', label: 'Υπότιτλος Σελίδας', multiline: true },
    ],
  },
];

function getNestedValue(obj, dotKey) {
  return dotKey.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : ''), obj);
}

const AdminTextsEditor = () => {
  const { i18n } = useTranslation();
  const [overrides, setOverrides] = useState({ en: {}, el: {} });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    fetchSiteConfig(supabase).then((config) => {
      setOverrides(config.textOverrides || { en: {}, el: {} });
      setLoading(false);
    });
  }, []);

  const getValue = (lang, key) => {
    const custom = overrides[lang]?.[key];
    if (custom !== undefined) return custom;
    return getNestedValue(lang === 'el' ? translationEL : translationEN, key);
  };

  const handleChange = (lang, key, value) => {
    setOverrides((prev) => ({
      ...prev,
      [lang]: {
        ...(prev[lang] || {}),
        [key]: value,
      },
    }));
    setSavedMsg('');
  };

  const handleResetField = (key) => {
    setOverrides((prev) => {
      const nextEn = { ...(prev.en || {}) };
      const nextEl = { ...(prev.el || {}) };
      delete nextEn[key];
      delete nextEl[key];
      return { en: nextEn, el: nextEl };
    });
    setSavedMsg('');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      await saveSiteConfig(supabase, { textOverrides: overrides });
      applyTextOverridesToI18n(i18n, overrides);
      setSavedMsg('Οι αλλαγές αποθηκεύτηκαν και είναι ήδη live στο site!');
    } catch (err) {
      alert('Σφάλμα αποθήκευσης: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-24 bg-white rounded-3xl border border-slate-100 shadow-sm">
        <Loader2 className="animate-spin text-cyan-500" size={40} />
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-600 flex items-center justify-center">
            <Type size={20} />
          </div>
          <div>
            <h2 className="font-bold text-slate-900">Επεξεργασία Τίτλων & Κειμένων Site</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Αλλάξτε όποιον τίτλο ή υπότιτλο θέλετε στα Αγγλικά και στα Ελληνικά και πατήστε Αποθήκευση.
            </p>
          </div>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-cyan-600 text-white px-6 py-3 rounded-xl font-medium transition-colors shadow-sm disabled:opacity-60"
        >
          {saving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
          {saving ? 'Αποθήκευση...' : 'Αποθήκευση Αλλαγών'}
        </button>
      </div>

      {savedMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-2xl flex items-center gap-3 text-sm font-medium">
          <CheckCircle2 size={20} />
          {savedMsg}
        </div>
      )}

      {EDITABLE_SECTIONS.map((section) => (
        <div key={section.group} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-5">
          <h3 className="font-bold text-slate-900 text-base border-b border-slate-100 pb-3">{section.group}</h3>
          <div className="space-y-5">
            {section.fields.map((field) => (
              <div key={field.key} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">{field.label}</span>
                  {(overrides.en?.[field.key] !== undefined || overrides.el?.[field.key] !== undefined) && (
                    <button
                      type="button"
                      onClick={() => handleResetField(field.key)}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-700 transition-colors"
                      title="Επαναφορά αρχικού κειμένου"
                    >
                      <RotateCcw size={12} />
                      Επαναφορά
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">English (EN)</label>
                    {field.multiline ? (
                      <textarea
                        rows={2}
                        value={getValue('en', field.key)}
                        onChange={(e) => handleChange('en', field.key, e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500"
                      />
                    ) : (
                      <input
                        type="text"
                        value={getValue('en', field.key)}
                        onChange={(e) => handleChange('en', field.key, e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">Ελληνικά (EL)</label>
                    {field.multiline ? (
                      <textarea
                        rows={2}
                        value={getValue('el', field.key)}
                        onChange={(e) => handleChange('el', field.key, e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500"
                      />
                    ) : (
                      <input
                        type="text"
                        value={getValue('el', field.key)}
                        onChange={(e) => handleChange('el', field.key, e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500"
                      />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </form>
  );
};

export default AdminTextsEditor;
