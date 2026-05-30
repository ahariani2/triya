import React from 'react';

const LOGO_IDS = [
  '1pHMElsG-cCL4irPr8_kFxwpn3yuqICnm',
  '1-r1icNHZwBUD5Dm7cMgmYM49RQ-cHrGX',
  '1kQStj99hGYPa7rr8pB-2VttwgvQP8nFw',
  '191vNQAY4wpdf5_XQxuPwsj2Z517zXiY2',
  '13H0KWDVdp4zz-uEWQAor9EpBZX_gO-zG',
  '1M_NXXc1UNJ-CDxLEP_8b3b-SiQs4PxLP',
  '1G8jnOlAyJKuyYxKsRrzuPdKBcopiSA6C',
  '19MiAUMUy3PuE_V4Hkeys4cWpav1HWCdJ',
  '1a8l-b1ZMuNoDsYqqSig9EvsnHlZzmDVJ',
  '1Xz7O4eZUL-WIpPuFYOPXfeBCDRprewEZ',
  '1Y3NJJ_6R_Ny_FngPqoYtRzAeFJ_3SBNV',
  '1u33kE9LqzYNZt4_4Ze7PRiMr_8AS_pvg',
  '1p3lQfVhhsAU1FV3HZQXLvH2acFtDT1LX',
  '1wQ6McjhvDEZslKyrGQcRDt8vNukwDU4x',
  '15x0hBtp_zR3dS0RwmgaNtjKRdovUpIXv'
];

export default function TrustBar() {
  // Seamless loop requires duplicating the logo list once
  const duplicatedLogos = [...LOGO_IDS, ...LOGO_IDS];

  return (
    <section className="bg-triya-alabaster border-y border-triya-apricot/30 py-10 overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 text-center">
        <p className="font-lato text-xs md:text-sm font-extrabold tracking-[0.25em] text-triya-terracotta/75 uppercase mb-2">
          TRUSTED BY BUSINESSES LARGE AND SMALL
        </p>
      </div>

      <div className="logo-slider">
        <div className="logo-track">
          {duplicatedLogos.map((id, index) => (
            <div key={`${id}-${index}`} className="logo-slide">
              <img
                src={`https://lh3.googleusercontent.com/u/0/d/${id}`}
                alt={`Client partner logo ${index + 1}`}
                loading="lazy"
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
