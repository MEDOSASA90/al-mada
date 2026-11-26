import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'المدى للرعاية الصحية الموحدة — Al-Mada',
    short_name: 'المدى الصحي',
    description: 'منصة وبوابة المريض الموحدة: الملف الطبي، الروشتات، أقرب صيدلية ومعمل، الساعات الذكية، والاستشارات.',
    start_url: '/portal',
    display: 'standalone',
    background_color: '#f8fafc',
    theme_color: '#0f766e',
    dir: 'rtl',
    lang: 'ar',
  };
}
