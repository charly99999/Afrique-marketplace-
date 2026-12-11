import logoNormal from '../assets/images/logo_afrique_business.jpg';
import logoNoel from '../assets/images/logo_afrique_business_noel_512.jpg';

/**
 * Logo officiel Afrique Business (éléphant doré).
 * En décembre, la version avec chapeau de Père Noël s'affiche
 * automatiquement ; dès janvier, le logo normal revient tout seul.
 * Les icônes PWA statiques (public/) sont en version Noël pour décembre :
 * pour revenir en arrière, recopier les fichiers de assets-originals/
 * dans public/ (voir scripts/generate-christmas-logo.py).
 */
export const isChristmasSeason = new Date().getMonth() === 11; // décembre

export const officialLogoImg: string = isChristmasSeason ? logoNoel : logoNormal;
