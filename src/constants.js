export const CLIENT_ID = '763953584724-bimpnqn35qv300vq72t53g0b482l8p4r.apps.googleusercontent.com';
export const SCOPES = 'https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.metadata.readonly';

export const extractSpreadsheetId = (input) => {
  if (!input) return '';
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : trimmed;
};

export const DOG_BREEDS = [
  'Ausztrál Juhászkutya', 'Beagle', 'Belga, Brüsszeli Griffon - Nyírva', 'Belga, Brüsszeli Griffon - Trimmelve',
  'Berni Pásztor', 'Bichon Frisé', 'Bolognese', 'Border Collie', 'Boston Terrier', 'Bűzmirigytisztítás',
  'Cavalier King Charles Spániel', 'Cavalier King Charles Spániel - Nyírva', 'Cavapoo', 'Cica - Fésülve',
  'Cica - Nyírva', 'Cockapoo', 'Corgi', 'Csivava', 'Egészségügyi (fülszőrszedés, fültisztítás, mancsnyírás, karomvágás, e.ü.-i nyírás)',
  'Francia Bulldog', 'Golden Retriever', 'Goldendoodle', 'Havanese', 'Havapoo', 'Hosszúszőrű Tacskó',
  'Husky', 'Jack Russell Terrier - Nyírva', 'Jack Russell Terrier - Trimmelve', 'Karomvágás',
  'Keverék 10 kg alatt', 'Keverék 10 kg alatt - Trimmelve', 'Keverék 10-20 kg', 'Keverék 10-20 kg - Trimmelve',
  'Keverék 20-30 kg', 'Keverék 30-40 kg', 'Keverék rövidszőrű', 'Labradoodle', 'Labrador', 'Lagotto',
  'Malamut', 'Máltai', 'Maltipoo', 'Mopsz', 'Mudi', 'Németjuhász', 'Papillon', 'Pekingi Palotakutya',
  'Pekingi Palotakutya - Nyírva', 'Pomerániai törpespicc', 'Puli - Nyírva', 'Pumi', 'Schnauzer - Közép Nyírva',
  'Schnauzer - Közép Trimmelve', 'Schnauzer - Óriás Nyírva', 'Schnauzer - Törpe Nyírva', 'Schnauzer - Törpe Trimmelve',
  'Sheltie', 'Shiba Inu', 'Shih-tzu', 'Skótjuhász', 'Spániel - Nyírva', 'Spániel - Trimmelve',
  'Szálkás Tacskó - Nyírva', 'Szálkás Tacskó - Trimmelve', 'Szamojed', 'Tacskó', 'Ultrahangos fogkőeltávolítás', 'Fogkő',
  'Uszkár - Közép (35-45cm)', 'Uszkár - Óriás (45cm-)', 'Uszkár - Toy (24-28cm)', 'Uszkár - Törpe (28-35cm)',
  'Vizsla', 'Westie', 'Yorkshire Terrier - 5kg alatt', 'Yorkshire Terrier - 5kg felett'
];
