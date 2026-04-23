import { Helmet } from 'react-helmet-async';

export default function Seo({ title, description, path = '/' }) {
  const fullTitle = title ? `${title} | Hospitra` : 'Hospitra | Find The Right Care';
  const desc =
    description ||
    'Hospitra — One platform for all your healthcare needs. Book doctors, diagnostics, and emergency services instantly.';
  const url = `https://hospitra.com${path}`;

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={desc} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={desc} />
      <meta property="og:url" content={url} />
      <link rel="canonical" href={url} />
    </Helmet>
  );
}
