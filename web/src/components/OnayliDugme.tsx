"use client";

// Geri alinmasi zahmetli panel islemleri (randevu iptali, ceza kaldirma) icin: tiklayinca once sorar.
// Form icinde submit dugmesi olarak kullanilir; "Vazgec" denirse form gonderilmez.
export default function OnayliDugme({ soru, className, title, children }: { soru: string; className?: string; title?: string; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      className={className}
      title={title}
      onClick={(e) => {
        if (!window.confirm(soru)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
