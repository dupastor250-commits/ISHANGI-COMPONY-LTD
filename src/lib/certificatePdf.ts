import { jsPDF } from 'jspdf';
import type { CertificateRecord, Language } from '../types.ts';
import { localizeTrainingTrack } from '../i18n.ts';

export function downloadCertificatePdf(cert: CertificateRecord, language: Language = 'en') {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Warm parchment paper tint
  doc.setFillColor(250, 249, 245);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  // Outer Deep Emerald Border
  doc.setDrawColor(36, 92, 58);
  doc.setLineWidth(2.4);
  doc.rect(10, 10, pageWidth - 20, pageHeight - 20);

  // Inner Champagne Gold Border
  doc.setDrawColor(182, 147, 84);
  doc.setLineWidth(0.7);
  doc.rect(14, 14, pageWidth - 28, pageHeight - 28);

  // Top Header Band
  doc.setFillColor(36, 92, 58);
  doc.rect(14, 14, pageWidth - 28, 22, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('ISHANGI COMPANY LTD — RWANDA', pageWidth / 2, 24, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text('Head Office: Ruhango, Southern Province, Rwanda  |  Tel: +250 785 006 876  |  www.ishangicompany.com', pageWidth / 2, 31, {
    align: 'center',
  });

  // Certificate Main Title
  doc.setTextColor(36, 92, 58);
  doc.setFont('times', 'bold');
  doc.setFontSize(28);
  const titleText =
    language === 'rw'
      ? 'IMPAMYABUMENYI Y’AMAHUGURWA'
      : language === 'fr'
        ? 'CERTIFICAT OFFICIEL DE RÉUSSITE'
        : 'OFFICIAL CERTIFICATE OF COMPLETION';
  doc.text(titleText, pageWidth / 2, 56, { align: 'center' });

  // Gold horizontal accent
  doc.setDrawColor(182, 147, 84);
  doc.setLineWidth(0.8);
  doc.line(pageWidth / 2 - 48, 61, pageWidth / 2 + 48, 61);

  // Subtitle / Award Lead-in
  doc.setTextColor(74, 102, 85);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11.5);
  const leadText =
    language === 'rw'
      ? 'ISHANGI COMPANY LTD ihamije ko umunyeshuri ukurikira yarangije amahugurwa yose y’ingirakamaro:'
      : language === 'fr'
        ? 'ISHANGI COMPANY LTD certifie par la présente que le participant ci-dessous a validé avec succès :'
        : 'This is to certify that the participant below has successfully completed all practical requirements for:';
  doc.text(leadText, pageWidth / 2, 72, { align: 'center' });

  // Participant Full Name
  doc.setTextColor(37, 59, 46);
  doc.setFont('times', 'bold');
  doc.setFontSize(27);
  doc.text(cert.participantName.toUpperCase(), pageWidth / 2, 89, { align: 'center' });

  // Participant District
  if (cert.district) {
    doc.setTextColor(74, 102, 85);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.text(`${language === 'rw' ? 'Akarere' : 'District'}: ${cert.district}, Rwanda`, pageWidth / 2, 97, {
      align: 'center',
    });
  }

  // Completed 3 Mandatory Programs Box
  doc.setFillColor(237, 245, 232);
  doc.setDrawColor(207, 229, 204);
  doc.setLineWidth(0.5);
  doc.roundedRect(36, 105, pageWidth - 72, 38, 3, 3, 'FD');

  doc.setTextColor(36, 92, 58);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  const tracksTitle =
    language === 'rw'
      ? 'AMASOMO YOSE UKO ARI 3 YARANGIWE NEZA (3/3):'
      : language === 'fr'
        ? 'TOUS LES 3 PROGRAMMES OBLIGATOIRES VALIDÉS (3/3) :'
        : 'ALL 3 MANDATORY PRACTICAL TRAINING TRACKS COMPLETED (3/3):';
  doc.text(tracksTitle, pageWidth / 2, 115, { align: 'center' });

  const trackNames = (
    cert.completedPrograms && cert.completedPrograms.length >= 3
      ? cert.completedPrograms
      : (['soap_making', 'mushroom_cultivation', 'juice_making'] as const)
  ).map((t, idx) => `${idx + 1}. ${localizeTrainingTrack(t, language)}`);

  doc.setTextColor(37, 59, 46);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(trackNames.join('     |     '), pageWidth / 2, 128, { align: 'center' });

  doc.setTextColor(74, 102, 85);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const sealNote =
    language === 'rw'
      ? 'Impamyabumenyi yemewe ku rwego rw’ikigo nyuma y’isuzuma ry’amahugurwa yose.'
      : language === 'fr'
        ? 'Certificat vérifiable officiellement après validation complète des trois ateliers.'
        : 'Issued strictly upon verified completion of all three ISHANGI practical entrepreneurship programs.';
  doc.text(sealNote, pageWidth / 2, 137, { align: 'center' });

  // Bottom Row: Certificate ID + Date + Director Signature
  const bottomY = 166;

  // Left: Certificate ID & Status
  doc.setTextColor(37, 59, 46);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Certificate ID: ${cert.certificateNumber}`, 26, bottomY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const formattedDate = new Date(cert.issuedAt).toLocaleDateString('en-GB', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  doc.text(`${language === 'rw' ? 'Itariki Itangiweho' : language === 'fr' ? 'Date de délivrance' : 'Date Issued'}: ${formattedDate}`, 26, bottomY + 6);
  doc.setTextColor(cert.status === 'valid' ? 36 : 153, cert.status === 'valid' ? 92 : 27, cert.status === 'valid' ? 58 : 27);
  doc.text(
    `${language === 'rw' ? 'Imiterere' : 'Status'}: ${cert.status === 'valid' ? 'VALID / AUTHENTIC' : 'REVOKED'}`,
    26,
    bottomY + 12
  );

  // Right: Director Signature Block
  const sigX = pageWidth - 78;
  doc.setDrawColor(36, 92, 58);
  doc.setLineWidth(0.5);
  doc.line(sigX - 28, bottomY + 3, sigX + 28, bottomY + 3);

  doc.setTextColor(37, 59, 46);
  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.text('Dr. Tugirimana Victor', sigX, bottomY + 9, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(74, 102, 85);
  doc.text('Managing Director, ISHANGI COMPANY LTD', sigX, bottomY + 14, { align: 'center' });

  doc.save(`ISHANGI-Certificate-${cert.certificateNumber}.pdf`);
}
