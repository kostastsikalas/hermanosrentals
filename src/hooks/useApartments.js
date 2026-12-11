import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { apartments as fallbackApartments } from '../data/apartments';
import { fetchSiteConfig, saveSiteConfig } from '../lib/siteConfig';

// Helper to convert hardcoded apartments to the DB schema format for fallback
const getFallbackData = () => {
  return fallbackApartments.map(apt => ({
    id: apt.id,
    hosthub_id: apt.hosthub_id,
    title_en: apt.title_en || apt.titleKey,
    title_el: apt.title_el || apt.titleKey,
    floor_en: apt.floor_en || apt.floorKey,
    floor_el: apt.floor_el || apt.floorKey,
    capacity: apt.capacity,
    price: apt.price,
    amenities_en: apt.amenities_en || apt.amenitiesKeys,
    amenities_el: apt.amenities_el || apt.amenitiesKeys,
    images: apt.images,
    status: apt.status || 'available'
  }));
};

function enrichWithHosthub(rows) {
  return rows.map((apt) => {
    const match = fallbackApartments.find(
      (f) =>
        f.id === apt.id ||
        (f.title_en && apt.title_en && f.title_en.toLowerCase() === apt.title_en.toLowerCase())
    );
    return match ? { ...apt, hosthub_id: apt.hosthub_id || match.hosthub_id } : apt;
  });
}

export function useApartments() {
  const [apartments, setApartments] = useState([]);
  const [seasonalRates, setSeasonalRates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchApartments();
  }, []);

  async function fetchApartments() {
    try {
      setLoading(true);
      const [{ data, error }, config] = await Promise.all([
        supabase.from('apartments').select('*').order('id', { ascending: true }),
        fetchSiteConfig(supabase),
      ]);

      setSeasonalRates(config.seasonalRates || []);

      if (error) {
        throw error;
      }

      if (data && data.length > 0) {
        setApartments(enrichWithHosthub(data));
      } else {
        setApartments(getFallbackData());
      }
    } catch (err) {
      console.error('Error fetching apartments:', err);
      setApartments(getFallbackData());
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function saveSeasonalRates(nextRates) {
    setSeasonalRates(nextRates);
    try {
      await saveSiteConfig(supabase, { seasonalRates: nextRates });
      return { success: true };
    } catch (err) {
      console.error('Error saving seasonal rates:', err);
      return { success: false, error: err.message };
    }
  }

  async function addApartment(apartment) {
    try {
      const { data, error } = await supabase
        .from('apartments')
        .insert([apartment])
        .select();

      if (error) throw error;
      if (data && data.length > 0) {
        setApartments(prev => [...prev, data[0]]);
      } else {
        // Fallback: re-fetch all if RLS blocked the select
        fetchApartments();
      }
      return { success: true };
    } catch (err) {
      console.error('Error adding apartment:', err);
      return { success: false, error: err.message };
    }
  }

  async function updateApartment(id, updates) {
    try {
      const { data, error } = await supabase
        .from('apartments')
        .update(updates)
        .eq('id', id)
        .select();

      if (error) throw error;
      if (data && data.length > 0) {
        setApartments(prev => prev.map(a => (a?.id === id ? data[0] : a)));
      } else {
        fetchApartments();
      }
      return { success: true };
    } catch (err) {
      console.error('Error updating apartment:', err);
      return { success: false, error: err.message };
    }
  }

  async function deleteApartment(id) {
    try {
      const { error } = await supabase
        .from('apartments')
        .delete()
        .eq('id', id);

      if (error) throw error;
      setApartments(prev => prev.filter(a => a.id !== id));
      return { success: true };
    } catch (err) {
      console.error('Error deleting apartment:', err);
      return { success: false, error: err.message };
    }
  }

  async function uploadImages(files) {
    try {
      const urls = [];
      for (const file of files) {
        const fileExt = file.name.split('.').pop();
        const fileName = `${Math.random().toString(36).substring(2, 15)}_${Date.now()}.${fileExt}`;
        const filePath = `${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from('apartment-images')
          .upload(filePath, file);

        if (uploadError) throw uploadError;

        const { data } = supabase.storage
          .from('apartment-images')
          .getPublicUrl(filePath);

        urls.push(data.publicUrl);
      }
      return { success: true, urls };
    } catch (err) {
      console.error('Error uploading images:', err);
      return { success: false, error: err.message };
    }
  }

  return {
    apartments,
    seasonalRates,
    loading,
    error,
    addApartment,
    updateApartment,
    deleteApartment,
    saveSeasonalRates,
    uploadImages,
    refreshApartments: fetchApartments
  };
}
