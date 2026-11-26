export type GeoAreaPreset = {
  key: string;
  labelAr: string;
  lat: number;
  lng: number;
};

export const EGYPT_AREA_COORDS: GeoAreaPreset[] = [
  { key: 'nasr_city', labelAr: 'مدينة نصر - القاهرة', lat: 30.0561, lng: 31.3301 },
  { key: 'heliopolis', labelAr: 'مصر الجديدة - القاهرة', lat: 30.0866, lng: 31.3225 },
  { key: 'dokki', labelAr: 'الدقي - الجيزة', lat: 30.0385, lng: 31.2119 },
  { key: 'mohandessin', labelAr: 'المهندسين - الجيزة', lat: 30.0609, lng: 31.2022 },
  { key: 'maadi', labelAr: 'المعادي - القاهرة', lat: 29.9602, lng: 31.2569 },
  { key: 'fifth_settlement', labelAr: 'التجمع الخامس - القاهرة الجديدة', lat: 30.0074, lng: 31.4913 },
  { key: 'sheikh_zayed', labelAr: 'الشيخ زايد - الجيزة', lat: 30.0226, lng: 30.9806 },
  { key: 'downtown', labelAr: 'وسط البلد / القصر العيني', lat: 30.0444, lng: 31.2357 },
];
