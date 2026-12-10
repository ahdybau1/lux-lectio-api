/**
 * Les 267 Souverains Pontifes, d'après la liste publiée par le Saint-Siège.
 * Source : vatican.va/content/vatican/fr/holy-father.html (consultée le 10 décembre 2026).
 * Dates telles que publiées : mois en chiffres romains, « ou » pour les dates incertaines.
 */

export interface Pape {
  numero: number;
  id: string;
  nom: string;
  debut: string | null;
  fin: string | null;
  enCours: boolean;
  /** Dossier des documents collectés sur vatican.va (12 derniers papes). */
  dossierDocuments: string | null;
}

export const SOURCE_PAPES = "Saint-Siège, liste des Souverains Pontifes (vatican.va/content/vatican/fr/holy-father.html), consultée le 10 décembre 2026";

export const PAPES: Pape[] = [
 {
  "numero": 1,
  "id": "pierre",
  "nom": "Pierre",
  "debut": null,
  "fin": "64 ou 67",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 2,
  "id": "lin",
  "nom": "Lin",
  "debut": "68",
  "fin": "79",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 3,
  "id": "anaclet",
  "nom": "Anaclet ou Clet",
  "debut": "80",
  "fin": "92",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 4,
  "id": "clement",
  "nom": "Clément",
  "debut": "92",
  "fin": "99",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 5,
  "id": "evariste",
  "nom": "Évariste",
  "debut": "99 ou 96",
  "fin": "108",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 6,
  "id": "alexandre-ier",
  "nom": "Alexandre Ier",
  "debut": "108 ou 109",
  "fin": "116 ou 119",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 7,
  "id": "sixte-ier",
  "nom": "Sixte Ier",
  "debut": "117 ou 119",
  "fin": "126 ou 128",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 8,
  "id": "telesphore",
  "nom": "Télésphore",
  "debut": "127 ou 128",
  "fin": "137 ou 138",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 9,
  "id": "hygin",
  "nom": "Hygin",
  "debut": "138",
  "fin": "142 ou 149",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 10,
  "id": "pie-ier",
  "nom": "Pie Ier",
  "debut": "142 ou 146",
  "fin": "157 ou 161",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 11,
  "id": "anicet",
  "nom": "Anicet",
  "debut": "150 ou 157",
  "fin": "153 ou 168",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 12,
  "id": "soter",
  "nom": "Soter",
  "debut": "162 ou 168",
  "fin": "170 ou 177",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 13,
  "id": "eleuthere",
  "nom": "Éleuthère",
  "debut": "171 ou 177",
  "fin": "185 ou 193",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 14,
  "id": "victor-ier",
  "nom": "Victor Ier",
  "debut": "186 ou 189",
  "fin": "197 ou 201",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 15,
  "id": "zephyrin",
  "nom": "Zéphyrin",
  "debut": "198",
  "fin": "217 ou 218",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 16,
  "id": "calixte-ier",
  "nom": "Calixte Ier",
  "debut": "218",
  "fin": "222",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 17,
  "id": "urbain-ier",
  "nom": "Urbain Ier",
  "debut": "222",
  "fin": "230",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 18,
  "id": "pontien",
  "nom": "Pontien",
  "debut": "21.VII.230",
  "fin": "28.IX.235",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 19,
  "id": "antere",
  "nom": "Antère",
  "debut": "21.XI.235",
  "fin": "3.I.236",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 20,
  "id": "fabien",
  "nom": "Fabien",
  "debut": "... 236",
  "fin": "20.I.250",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 21,
  "id": "corneille",
  "nom": "Corneille",
  "debut": "6 ou 13.III.251",
  "fin": "... VI.253",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 22,
  "id": "lucius-ier",
  "nom": "Lucius Ier",
  "debut": "... VI ou VII.253",
  "fin": "5.III.254",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 23,
  "id": "etienne-ier",
  "nom": "Étienne Ier",
  "debut": "12.III.254",
  "fin": "2.VIII.257",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 24,
  "id": "sixte-ii",
  "nom": "Sixte II",
  "debut": "30.VIII.257",
  "fin": "6.VIII.258",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 25,
  "id": "denys",
  "nom": "Denys",
  "debut": "22.VII.259",
  "fin": "26.XII.268",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 26,
  "id": "felix-ier",
  "nom": "Félix Ier",
  "debut": "5.I.269",
  "fin": "30.XII.274",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 27,
  "id": "eutychien",
  "nom": "Eutychien",
  "debut": "4.I.275",
  "fin": "7.XII.283",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 28,
  "id": "caius",
  "nom": "Caïus",
  "debut": "17.XII.283",
  "fin": "22.IV.296",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 29,
  "id": "marcelin",
  "nom": "Marcelin",
  "debut": "30.VI.296",
  "fin": "25.X.304",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 30,
  "id": "marcel-ier",
  "nom": "Marcel Ier",
  "debut": "306",
  "fin": "16.I.309",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 31,
  "id": "eusebe",
  "nom": "Eusèbe",
  "debut": "18.IV.309",
  "fin": "17.VIII.309",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 32,
  "id": "miltiade",
  "nom": "Miltiade ou Melchiade",
  "debut": "2.VII.311",
  "fin": "10.I.314",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 33,
  "id": "sylvestre-ier",
  "nom": "Sylvestre Ier",
  "debut": "31.I.314",
  "fin": "31.XII.335",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 34,
  "id": "marc",
  "nom": "Marc",
  "debut": "18.I.336",
  "fin": "7.X.336",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 35,
  "id": "jules-ier",
  "nom": "Jules Ier",
  "debut": "6.II.337",
  "fin": "12.IV.352",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 36,
  "id": "libere",
  "nom": "Libère",
  "debut": "17.V.352",
  "fin": "24.IX.366",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 37,
  "id": "damase-ier",
  "nom": "Damase Ier",
  "debut": "1.X.366",
  "fin": "11.XII.384",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 38,
  "id": "sirice",
  "nom": "Sirice",
  "debut": "15 ou 22 ou 29.XII.384",
  "fin": "26.XI.399",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 39,
  "id": "anastase-ier",
  "nom": "Anastase Ier",
  "debut": "27.XI.399",
  "fin": "19.XII.401",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 40,
  "id": "innocent-ier",
  "nom": "Innocent Ier",
  "debut": "22.XII.401",
  "fin": "12.III.417",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 41,
  "id": "zosime",
  "nom": "Zosime",
  "debut": "18.III.417",
  "fin": "26.XII.418",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 42,
  "id": "boniface-ier",
  "nom": "Boniface Ier",
  "debut": "28,29.XII.418",
  "fin": "4.IX.422",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 43,
  "id": "celestin-ier",
  "nom": "Célestin Ier",
  "debut": "10.IX.422",
  "fin": "27.VII.432",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 44,
  "id": "sixte-iii",
  "nom": "Sixte III",
  "debut": "31.VII.432",
  "fin": "19.VIII.440",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 45,
  "id": "leon-ier",
  "nom": "Léon Ier",
  "debut": "29.IX.440",
  "fin": "10.XI.461",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 46,
  "id": "hilaire",
  "nom": "Hilaire",
  "debut": "19.XI.461",
  "fin": "29.II.468",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 47,
  "id": "simplicius",
  "nom": "Simplicius ou Simplice",
  "debut": "3.III.468",
  "fin": "10.III.483",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 48,
  "id": "felix-iii",
  "nom": "Félix III",
  "debut": "13.III.483",
  "fin": "25.II ou 1.III.492",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 49,
  "id": "gelase-ier",
  "nom": "Gélase Ier",
  "debut": "1.III.492",
  "fin": "21.XI.496",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 50,
  "id": "anastase-ii",
  "nom": "Anastase II",
  "debut": "24.XI.496",
  "fin": "19.XI.498",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 51,
  "id": "symmaque",
  "nom": "Symmaque",
  "debut": "22.XI.498",
  "fin": "19.VII.514",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 52,
  "id": "hormisdas",
  "nom": "Hormisdas",
  "debut": "20.VII.514",
  "fin": "6.VIII.523",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 53,
  "id": "jean-i",
  "nom": "Jean I",
  "debut": "13.VIII.523",
  "fin": "18.V.526",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 54,
  "id": "felix-iv",
  "nom": "Félix IV",
  "debut": "12.VII.526",
  "fin": "20 ou 22.IX.530",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 55,
  "id": "boniface-ii",
  "nom": "Boniface II",
  "debut": "20 ou 22.IX.530",
  "fin": "17.X.532",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 56,
  "id": "jean-ii",
  "nom": "Jean II",
  "debut": "31.XII.532, 2.I.533",
  "fin": "8.V.535",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 57,
  "id": "agapet-ier",
  "nom": "Agapet Ier",
  "debut": "13.V.535",
  "fin": "22.IV.536",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 58,
  "id": "silvere",
  "nom": "Silvère",
  "debut": "8.VI.536",
  "fin": "... 537",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 59,
  "id": "vigile",
  "nom": "Vigile",
  "debut": "29.III.537",
  "fin": "7.VI.555",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 60,
  "id": "pelage-ier",
  "nom": "Pélage Ier",
  "debut": "16.IV.556",
  "fin": "4.III.561",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 61,
  "id": "jean-iii",
  "nom": "Jean III",
  "debut": "17.VII.561",
  "fin": "13.VII.574",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 62,
  "id": "benoit-ier",
  "nom": "Benoît Ier",
  "debut": "2.VI.575",
  "fin": "30.VII.579",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 63,
  "id": "pelage-ii",
  "nom": "Pélage II",
  "debut": "26.XI.579",
  "fin": "7.II.590",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 64,
  "id": "gregoire-ier",
  "nom": "Grégoire Ier",
  "debut": "3.IX.590",
  "fin": "12.III.604",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 65,
  "id": "sabinien",
  "nom": "Sabinien",
  "debut": "... III, 13.IX.604",
  "fin": "22.II.606",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 66,
  "id": "boniface-iii",
  "nom": "Boniface III",
  "debut": "19.II.607",
  "fin": "10.XI.607",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 67,
  "id": "boniface-iv",
  "nom": "Boniface IV",
  "debut": "25.VIII.608",
  "fin": "8.V.615",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 68,
  "id": "dieudonne",
  "nom": "Dieudonné ou Adéodat Ier",
  "debut": "19.X.615",
  "fin": "8.XI.618",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 69,
  "id": "boniface-v",
  "nom": "Boniface V",
  "debut": "23.XII.619",
  "fin": "23.X.625",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 70,
  "id": "honorius-ier",
  "nom": "Honorius Ier",
  "debut": "27.X.625",
  "fin": "12.X.638",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 71,
  "id": "severin",
  "nom": "Sévérin",
  "debut": "... X.638, 28.V.640",
  "fin": "2.VIII.640",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 72,
  "id": "jean-iv",
  "nom": "Jean IV",
  "debut": "... VIII, 24.XII.640",
  "fin": "12.X.642",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 73,
  "id": "theodore-ier",
  "nom": "Théodore Ier",
  "debut": "12.X, 24.XI.642",
  "fin": "14.V.649",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 74,
  "id": "martin-ier",
  "nom": "Martin Ier",
  "debut": "5.VII.649",
  "fin": "16.IX.655",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 75,
  "id": "eugene-ier",
  "nom": "Eugène Ier",
  "debut": "10.VIII.654",
  "fin": "2.VI.657",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 76,
  "id": "vitalien",
  "nom": "Vitalien",
  "debut": "30.VII.657",
  "fin": "27.I.672",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 77,
  "id": "adeodat-ii",
  "nom": "Adéodat II",
  "debut": "11.IV.672",
  "fin": "16.VI.676",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 78,
  "id": "domnus",
  "nom": "Domnus ou Donus",
  "debut": "2.XI.676",
  "fin": "11.IV.678",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 79,
  "id": "agathon",
  "nom": "Agathon",
  "debut": "27.VI.678",
  "fin": "10.I.681",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 80,
  "id": "leon-ii",
  "nom": "Léon II",
  "debut": "... I.681, 17.VIII.682",
  "fin": "3.VII.683",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 81,
  "id": "benoit-ii",
  "nom": "Benoît II",
  "debut": "26.VI.684",
  "fin": "8.V.685",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 82,
  "id": "jean-v",
  "nom": "Jean V",
  "debut": "23.VII.685",
  "fin": "2.VIII.686",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 83,
  "id": "conon",
  "nom": "Conon",
  "debut": "23.X.686",
  "fin": "21.IX.687",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 84,
  "id": "serge-ier",
  "nom": "Serge Ier",
  "debut": "15.XII.687",
  "fin": "7.IX.701",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 85,
  "id": "jean-vi",
  "nom": "Jean VI",
  "debut": "30.X.701",
  "fin": "11.I.705",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 86,
  "id": "jean-vii",
  "nom": "Jean VII",
  "debut": "1.III.705",
  "fin": "18.X.707",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 87,
  "id": "sisinnius",
  "nom": "Sisinnius",
  "debut": "15.I.708",
  "fin": "4.II.708",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 88,
  "id": "constantin",
  "nom": "Constantin",
  "debut": "25.III.708",
  "fin": "9.IV.715",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 89,
  "id": "gregoire-ii",
  "nom": "Grégoire II",
  "debut": "19.V.715",
  "fin": "11.II.731",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 90,
  "id": "gregoire-iii",
  "nom": "Grégoire III",
  "debut": "18.III.731",
  "fin": "28.XI.741",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 91,
  "id": "zacharie",
  "nom": "Zacharie",
  "debut": "3.XII.741",
  "fin": "15.III.752",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 92,
  "id": "etienne-ii",
  "nom": "Étienne II",
  "debut": "26.III.752",
  "fin": "26.IV.757",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 93,
  "id": "paul-i",
  "nom": "Paul I",
  "debut": "... IV, 29.V.757",
  "fin": "28.VI.767",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 94,
  "id": "etienne-iii",
  "nom": "Étienne III",
  "debut": "1,7.VIII.768",
  "fin": "24.I.772",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 95,
  "id": "adrien-ier",
  "nom": "Adrien Ier",
  "debut": "1,9.II.772",
  "fin": "25.XII.795",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 96,
  "id": "leon-iii",
  "nom": "Léon III",
  "debut": "26,27.XII.795",
  "fin": "12.VI.816",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 97,
  "id": "etienne-iv",
  "nom": "Étienne IV",
  "debut": "22.VI.816",
  "fin": "24.I.817",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 98,
  "id": "pascal-i",
  "nom": "Pascal I",
  "debut": "25.I.817",
  "fin": "... II-V.824",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 99,
  "id": "eugene-ii",
  "nom": "Eugène II",
  "debut": "... II-V.824",
  "fin": "...VIII.827",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 100,
  "id": "valentin",
  "nom": "Valentin",
  "debut": "... VIII.827",
  "fin": "...IX.827",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 101,
  "id": "gregoire-iv",
  "nom": "Grégoire IV",
  "debut": "... IX.827, 29.III.828",
  "fin": "25.I.844",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 102,
  "id": "serge-ii",
  "nom": "Serge II",
  "debut": "25.I.844",
  "fin": "27.I.847",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 103,
  "id": "leon-iv",
  "nom": "Léon IV",
  "debut": "...I,10.V.847",
  "fin": "17.VII.855",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 104,
  "id": "benoit-iii",
  "nom": "Benoît III",
  "debut": "...VII, 29.IX.855",
  "fin": "17.IV.858",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 105,
  "id": "nicolas-ier",
  "nom": "Nicolas Ier",
  "debut": "24.IV.858",
  "fin": "13.XI.867",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 106,
  "id": "adrien-ii",
  "nom": "Adrien II",
  "debut": "14.XII.867",
  "fin": "...XI ou XII.872",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 107,
  "id": "jean-viii",
  "nom": "Jean VIII",
  "debut": "14.XII.872",
  "fin": "16.XII.882",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 108,
  "id": "marin-ier",
  "nom": "Marin Ier",
  "debut": "... XII.882",
  "fin": "15.V.884",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 109,
  "id": "adrien-iii",
  "nom": "Adrien III",
  "debut": "17.V.884",
  "fin": "...VIII ou IX.885",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 110,
  "id": "etienne-v",
  "nom": "Étienne V",
  "debut": "...IX.885",
  "fin": "14.IX.891",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 111,
  "id": "formose",
  "nom": "Formose",
  "debut": "6.X.891",
  "fin": "4.IV.896",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 112,
  "id": "boniface-vi",
  "nom": "Boniface VI",
  "debut": "11.IV.896",
  "fin": "26.IV.896",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 113,
  "id": "etienne-vi",
  "nom": "Étienne VI",
  "debut": "...V ou VI.896",
  "fin": "...VII ou VIII.897",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 114,
  "id": "romain",
  "nom": "Romain",
  "debut": "...VII ou VIII.897",
  "fin": "...XI.897",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 115,
  "id": "theodore-ii",
  "nom": "Théodore II",
  "debut": "...XII.897",
  "fin": "...XII.897 ou I.898",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 116,
  "id": "jean-ix",
  "nom": "Jean IX",
  "debut": "..XII.897 ou I.898",
  "fin": "...I-V.900",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 117,
  "id": "benoit-iv",
  "nom": "Benoît IV",
  "debut": "...I-V.900",
  "fin": "...VII.903",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 118,
  "id": "leon-v",
  "nom": "Léon V",
  "debut": "... VII.903",
  "fin": "... IX.903",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 119,
  "id": "serge-iii",
  "nom": "Serge III",
  "debut": "29.I.904",
  "fin": "14.IV.911",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 120,
  "id": "anastase-iii",
  "nom": "Anastase III",
  "debut": "... VI ou IX.911",
  "fin": "... VI ou VIII ou X.913",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 121,
  "id": "landon",
  "nom": "Landon",
  "debut": "... VII ou XI.913",
  "fin": "... III.914",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 122,
  "id": "jean-x",
  "nom": "Jean X",
  "debut": "... III ou IV.914",
  "fin": "... V ou VI.928",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 123,
  "id": "leon-vi",
  "nom": "Léon VI",
  "debut": "... V ou VI.928",
  "fin": "... XII.928 ou I.929",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 124,
  "id": "etienne-vii",
  "nom": "Étienne VII",
  "debut": "...I.929",
  "fin": "...II.931",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 125,
  "id": "jean-xi",
  "nom": "Jean XI",
  "debut": "...III.931",
  "fin": "...I.936",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 126,
  "id": "leon-vii",
  "nom": "Léon VII",
  "debut": "...I.936",
  "fin": "13.VII.939",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 127,
  "id": "etienne-viii",
  "nom": "Étienne VIII",
  "debut": "14.VII.939",
  "fin": "... X.942",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 128,
  "id": "marin-ii",
  "nom": "Marin II",
  "debut": "30.X,...XI.942",
  "fin": "...V.946",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 129,
  "id": "agapet-ii",
  "nom": "Agapet II",
  "debut": "10.V.946",
  "fin": "...XII.955",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 130,
  "id": "jean-xii",
  "nom": "Jean XII",
  "debut": "16.XII.955",
  "fin": "14.V.964",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 131,
  "id": "leon-viii",
  "nom": "Léon VIII",
  "debut": "4,6.XII.963",
  "fin": "...III.965",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 132,
  "id": "benoit-v",
  "nom": "Benoît V",
  "debut": "...V.964",
  "fin": "4.VII.964 ou 965",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 133,
  "id": "jean-xiii",
  "nom": "Jean XIII",
  "debut": "1.X.965",
  "fin": "6.IX.972",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 134,
  "id": "benoit-vi",
  "nom": "Benoît VI",
  "debut": "...XII.972, 19.I.973",
  "fin": "...VII.974",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 135,
  "id": "benoit-vii",
  "nom": "Benoît VII",
  "debut": "...X.974",
  "fin": "10.VII.983",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 136,
  "id": "jean-xiv",
  "nom": "Jean XIV",
  "debut": "...XI ou XII.983",
  "fin": "20.VIII.984",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 137,
  "id": "jean-xv",
  "nom": "Jean XV",
  "debut": "...VIII.985",
  "fin": "...III.996",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 138,
  "id": "gregoire-v",
  "nom": "Grégoire V",
  "debut": "3.V.996",
  "fin": "...II ou III.999",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 139,
  "id": "sylvestre-ii",
  "nom": "Sylvestre II",
  "debut": "2.IV.999",
  "fin": "12.V.1003",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 140,
  "id": "jean-xvii",
  "nom": "Jean XVII",
  "debut": "16.V.1003",
  "fin": "6.XI.1003",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 141,
  "id": "jean-xviii",
  "nom": "Jean XVIII",
  "debut": "25.XII.1003",
  "fin": "...VI ou VII.1009",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 142,
  "id": "serge-iv",
  "nom": "Serge IV",
  "debut": "31.VII.1009",
  "fin": "12.V.1012",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 143,
  "id": "benoit-viii",
  "nom": "Benoît VIII",
  "debut": "18.V.1012",
  "fin": "9.IV.1024",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 144,
  "id": "jean-xix",
  "nom": "Jean XIX",
  "debut": "19.IV.1024",
  "fin": "...1032",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 145,
  "id": "benoit-ix",
  "nom": "Benoît IX",
  "debut": "...VIII ou IX.1032",
  "fin": "...IX.1044",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 146,
  "id": "sylvestre-iii",
  "nom": "Sylvestre III",
  "debut": "13 ou 20.I.1045",
  "fin": "...III.1045",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 147,
  "id": "benoit-xi",
  "nom": "Benoît XI",
  "debut": "10.III.1045",
  "fin": "1.V.1045",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 148,
  "id": "gregoire-vi",
  "nom": "Grégoire VI",
  "debut": "1.V.1045",
  "fin": "20.XII.1046",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 149,
  "id": "clement-ii",
  "nom": "Clément II",
  "debut": "24.XII.1046",
  "fin": "9.X.1047",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 150,
  "id": "benoit-ix-150",
  "nom": "Benoît IX",
  "debut": "...X.1047",
  "fin": "... VIII.1048",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 151,
  "id": "damase-ii",
  "nom": "Damase II",
  "debut": "17.VII.1048",
  "fin": "9.VIII.1048",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 152,
  "id": "leon-ix",
  "nom": "Léon IX",
  "debut": "2,12.II.1049",
  "fin": "19.IV.1054",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 153,
  "id": "victor-ii",
  "nom": "Victor II",
  "debut": "13.IV.1055",
  "fin": "28.VII.1057",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 154,
  "id": "etienne-ix",
  "nom": "Étienne IX",
  "debut": "2,3.VIII.1057",
  "fin": "29.III.1058",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 155,
  "id": "nicolas-ii",
  "nom": "Nicolas II",
  "debut": "...XII.1058, 24.I.1059",
  "fin": "27.VII.1061",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 156,
  "id": "alexandre-ii",
  "nom": "Alexandre II",
  "debut": "30.IX, 1.X.1061",
  "fin": "21.IV.1073",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 157,
  "id": "gregoire-vii",
  "nom": "Grégoire VII",
  "debut": "22.IV,30.VI.1073",
  "fin": "25.V.1085",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 158,
  "id": "victor-iii",
  "nom": "Victor III",
  "debut": "24.V.1086, 9.V.1087",
  "fin": "16.IX.1087",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 159,
  "id": "urbain-ii",
  "nom": "Urbain II",
  "debut": "12.III.1088",
  "fin": "29.VII.1099",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 160,
  "id": "pascal-ii",
  "nom": "Pascal II",
  "debut": "13,14.VIII.1099",
  "fin": "21.I.1118",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 161,
  "id": "gelase-ii",
  "nom": "Gélase II",
  "debut": "24.I,10.III.1118",
  "fin": "28.I.1119",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 162,
  "id": "calixte-ii",
  "nom": "Calixte II",
  "debut": "2,9.II.1119",
  "fin": "13 ou 14.XII.1124",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 163,
  "id": "honorius-ii",
  "nom": "Honorius II",
  "debut": "15,21.XII.1124",
  "fin": "13 ou 14.II.1130",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 164,
  "id": "innocent-ii",
  "nom": "Innocent II",
  "debut": "14,23.II.1130",
  "fin": "24.IX.1143",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 165,
  "id": "celestin-ii",
  "nom": "Célestin II",
  "debut": "26.IX,3.X.1143",
  "fin": "8.III.1144",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 166,
  "id": "lucius-ii",
  "nom": "Lucius II",
  "debut": "12.III.1144",
  "fin": "15.II.1145",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 167,
  "id": "eugene-iii",
  "nom": "Eugène III",
  "debut": "15,18.II.1145",
  "fin": "8.VII.1153",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 168,
  "id": "anastase-iv",
  "nom": "Anastase IV",
  "debut": "12.VII.1153",
  "fin": "3.XII.1154",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 169,
  "id": "adrien-iv",
  "nom": "Adrien IV",
  "debut": "4,5.XII.1154",
  "fin": "1.IX.1159",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 170,
  "id": "alexandre-iii",
  "nom": "Alexandre III",
  "debut": "7,20.IX.1159",
  "fin": "30.VIII.1181",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 171,
  "id": "lucius-iii",
  "nom": "Lucius III",
  "debut": "1. 6.IX.1181",
  "fin": "25.IX.1185",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 172,
  "id": "urbain-iii",
  "nom": "Urbain III",
  "debut": "25.XI,1.XII.1185",
  "fin": "20.X.1187",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 173,
  "id": "gregoire-viii",
  "nom": "Grégoire VIII",
  "debut": "21.25.X.1187",
  "fin": "17.XII.1187",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 174,
  "id": "clement-iii",
  "nom": "Clément III",
  "debut": "19,20.XII.1187",
  "fin": "...III.1191",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 175,
  "id": "celestin-iii",
  "nom": "Célestin III",
  "debut": "10,14.IV.1191",
  "fin": "8.I.1198",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 176,
  "id": "innocent-iii",
  "nom": "Innocent III",
  "debut": "8.I,22.II.1198",
  "fin": "16.VII.1216",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 177,
  "id": "honorius-iii",
  "nom": "Honorius III",
  "debut": "18,24.VII.1216",
  "fin": "18.III.1227",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 178,
  "id": "gregoire-ix",
  "nom": "Grégoire IX",
  "debut": "19,21.III.1227",
  "fin": "22.VIII.1241",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 179,
  "id": "celestin-iv",
  "nom": "Célestin IV",
  "debut": "25,28.X.1241",
  "fin": "10.XI.1241",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 180,
  "id": "innocent-iv",
  "nom": "Innocent IV",
  "debut": "25,28.VI.1243",
  "fin": "7.XII.1254",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 181,
  "id": "alexandre-iv",
  "nom": "Alexandre IV",
  "debut": "12,20.XII.1254",
  "fin": "25.V.1261",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 182,
  "id": "urbain-iv",
  "nom": "Urbain IV",
  "debut": "29.VIII,4.IX.1261",
  "fin": "2.X.1264",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 183,
  "id": "clement-iv",
  "nom": "Clément IV",
  "debut": "5,22.II.1265",
  "fin": "29.XI.1268",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 184,
  "id": "gregoire-x",
  "nom": "Grégoire X",
  "debut": "1.IX.1271,27.III.1272",
  "fin": "10.I.1276",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 185,
  "id": "innocent-v",
  "nom": "Innocent V",
  "debut": "21.I,22.II.1276",
  "fin": "22.VI.1276",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 186,
  "id": "adrien-v",
  "nom": "Adrien V",
  "debut": "11.VII.1276",
  "fin": "18.VIII.1276",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 187,
  "id": "jean-xxi",
  "nom": "Jean XXI",
  "debut": "16,20.IX.1276",
  "fin": "20.V.1277",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 188,
  "id": "nicolas-iii",
  "nom": "Nicolas III",
  "debut": "25.XI, 26.XII.1277",
  "fin": "22.VIII.1280",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 189,
  "id": "martin-iv",
  "nom": "Martin IV",
  "debut": "22.II,23.III.1281",
  "fin": "29.III.1285",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 190,
  "id": "honorius-iv",
  "nom": "Honorius IV",
  "debut": "2.IV, 20.V.1285",
  "fin": "3.IV.1287",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 191,
  "id": "nicolas-iv",
  "nom": "Nicolas IV",
  "debut": "22.II.1288",
  "fin": "4.IV.1292",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 192,
  "id": "celestin-v",
  "nom": "Célestin V",
  "debut": "5.VII, 29.VIII.1294",
  "fin": "13.XII.1294",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 193,
  "id": "boniface-viii",
  "nom": "Boniface VIII",
  "debut": "24.XII.1294, 23.I.1295",
  "fin": "11.X.1303",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 194,
  "id": "benoit-xi-194",
  "nom": "Benoît XI",
  "debut": "22,27.X.1303",
  "fin": "7.VII.1304",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 195,
  "id": "clement-v",
  "nom": "Clément V",
  "debut": "5.VI, 14.XI.1305",
  "fin": "20.IV.1314",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 196,
  "id": "jean-xxii",
  "nom": "Jean XXII",
  "debut": "7.VIII,5.IX.1316",
  "fin": "4.XII.1334",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 197,
  "id": "benoit-xii",
  "nom": "Benoît XII",
  "debut": "20.XII.1334, 8.I.1335",
  "fin": "25.IV.1342",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 198,
  "id": "clement-vi",
  "nom": "Clément VI",
  "debut": "7,19.V.1342",
  "fin": "6.XII.1352",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 199,
  "id": "innocent-vi",
  "nom": "Innocent VI",
  "debut": "18,30.XII.1352",
  "fin": "12.IX.1362",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 200,
  "id": "urbain-v",
  "nom": "Urbain V",
  "debut": "28.IX,6.XI.1362",
  "fin": "19.XII.1370",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 201,
  "id": "gregoire-xi",
  "nom": "Grégoire XI",
  "debut": "30.XII.1370, 3.I.1371",
  "fin": "26.III.1378",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 202,
  "id": "urbain-vi",
  "nom": "Urbain VI",
  "debut": "8,18.IV.1378",
  "fin": "15.X.1389",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 203,
  "id": "boniface-ix",
  "nom": "Boniface IX",
  "debut": "2,9.XI.1389",
  "fin": "1.X.1404",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 204,
  "id": "innocent-vii",
  "nom": "Innocent VII",
  "debut": "17.X,11.XI.1404",
  "fin": "6.XI.1406",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 205,
  "id": "gregoire-xii",
  "nom": "Grégoire XII",
  "debut": "30.XI,19.XII.1406",
  "fin": "4.VII.1415",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 206,
  "id": "martin-v",
  "nom": "Martin V",
  "debut": "11,21.XI.1417",
  "fin": "20.II.1431",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 207,
  "id": "eugene-iv",
  "nom": "Eugène IV",
  "debut": "3,11.III.1431",
  "fin": "23.II.1447",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 208,
  "id": "nicolas",
  "nom": "Nicolas",
  "debut": "6,19.III.1447",
  "fin": "24.III.1455",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 209,
  "id": "calixte-iii",
  "nom": "Calixte III",
  "debut": "8,20.IV.1455",
  "fin": "6.VIII.1458",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 210,
  "id": "pie-ii",
  "nom": "Pie II",
  "debut": "19.VIII, 3.IX.1458",
  "fin": "14.VIII.1464",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 211,
  "id": "paul-ii",
  "nom": "Paul II",
  "debut": "30.VIII, 16.IX.1464",
  "fin": "26.VII.1471",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 212,
  "id": "sixte-iv",
  "nom": "Sixte IV",
  "debut": "1,9,25.VIII.1471",
  "fin": "12.VIII.1484",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 213,
  "id": "innocent-viii",
  "nom": "Innocent VIII",
  "debut": "29.VIII, 12.IX.1484",
  "fin": "25.VII.1492",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 214,
  "id": "alexandre-vi",
  "nom": "Alexandre VI",
  "debut": "11,26.VIII.1492",
  "fin": "18.VIII.1503",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 215,
  "id": "pie-iii",
  "nom": "Pie III",
  "debut": "22.IX, 1,8.X.1503",
  "fin": "18.X.1503",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 216,
  "id": "jules-ii",
  "nom": "Jules II",
  "debut": "1,26.XI.1503",
  "fin": "21.II.1513",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 217,
  "id": "leon-x",
  "nom": "Léon X",
  "debut": "11,19.III.1513",
  "fin": "1.XII.1521",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 218,
  "id": "adrien-vi",
  "nom": "Adrien VI",
  "debut": "9.I,31.VIII.1522",
  "fin": "14.IX.1523",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 219,
  "id": "clement-vii",
  "nom": "Clément VII",
  "debut": "19,26.XI.1523",
  "fin": "25.IX.1534",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 220,
  "id": "paul-iii",
  "nom": "Paul III",
  "debut": "13.X, 3.XI.1534",
  "fin": "10.XI.1549",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 221,
  "id": "jules-iii",
  "nom": "Jules III",
  "debut": "7,22.II.1550",
  "fin": "23.III.1555",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 222,
  "id": "marcel-ii",
  "nom": "Marcel II",
  "debut": "9,10.IV.1555",
  "fin": "1.V.1555",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 223,
  "id": "paul-iv",
  "nom": "Paul IV",
  "debut": "23,26.V.1555",
  "fin": "18.VIII.1559",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 224,
  "id": "pie-iv",
  "nom": "Pie IV",
  "debut": "26.XII.1559, 6.I.1560",
  "fin": "9.XII.1565",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 225,
  "id": "pie-v",
  "nom": "Pie V",
  "debut": "7,17.I.1566",
  "fin": "1.V.1572",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 226,
  "id": "gregoire-xiii",
  "nom": "Grégoire XIII",
  "debut": "13,25.V.1572",
  "fin": "10.IV.1585",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 227,
  "id": "sixte-v",
  "nom": "Sixte V",
  "debut": "24.IV, 1.V.1585",
  "fin": "27.VIII.1590",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 228,
  "id": "urbain-vii",
  "nom": "Urbain VII",
  "debut": "15.IX.1590",
  "fin": "27.IX.1590",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 229,
  "id": "gregoire-xiv",
  "nom": "Grégoire XIV",
  "debut": "5,8.XII.1590",
  "fin": "16.X.1591",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 230,
  "id": "innocent-ix",
  "nom": "Innocent IX",
  "debut": "29.X,3.XI.1591",
  "fin": "30.XII.1591",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 231,
  "id": "clement-viii",
  "nom": "Clément VIII",
  "debut": "30.I,9.II.1592",
  "fin": "3.III.1605",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 232,
  "id": "leon-xi",
  "nom": "Léon XI",
  "debut": "1,10.IV.1605",
  "fin": "27.IV.1605",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 233,
  "id": "paul-v",
  "nom": "Paul V",
  "debut": "16,29.V.1605",
  "fin": "28.I.1621",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 234,
  "id": "gregoire-xv",
  "nom": "Grégoire XV",
  "debut": "9,14.II.1621",
  "fin": "8.VII.1623",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 235,
  "id": "urbain-viii",
  "nom": "Urbain VIII",
  "debut": "6.VIII, 29.IX.1623",
  "fin": "29.VII.1644",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 236,
  "id": "innocent-x",
  "nom": "Innocent X",
  "debut": "15.IX,4.X.1644",
  "fin": "7.I.1655",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 237,
  "id": "alexandre-vii",
  "nom": "Alexandre VII",
  "debut": "7,18.IV.1655",
  "fin": "22.V.1667",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 238,
  "id": "clement-ix",
  "nom": "Clément IX",
  "debut": "20,26.VI.1667",
  "fin": "9.XII.1669",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 239,
  "id": "clement-x",
  "nom": "Clément X",
  "debut": "29.IV,11.V.1670",
  "fin": "22.VII.1676",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 240,
  "id": "innocent-xi",
  "nom": "Innocent XI",
  "debut": "21.IX, 4.X.1676",
  "fin": "12.VIII.1689",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 241,
  "id": "alexandre-viii",
  "nom": "Alexandre VIII",
  "debut": "6,16.X.1689",
  "fin": "1.II.1691",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 242,
  "id": "innocent-xii",
  "nom": "Innocent XII",
  "debut": "12,15.VII.1691",
  "fin": "27.IX.1700",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 243,
  "id": "clement-xi",
  "nom": "Clément XI",
  "debut": "23,30.XI, 8.XII.1700",
  "fin": "19.III.1721",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 244,
  "id": "innocent-xiii",
  "nom": "Innocent XIII",
  "debut": "8,18.V.1721",
  "fin": "7.III.1724",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 245,
  "id": "benoit-xiii",
  "nom": "Benoît XIII",
  "debut": "29.V, 4.VI.1724",
  "fin": "21.II.1730",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 246,
  "id": "clement-xii",
  "nom": "Clément XII",
  "debut": "12,16.VII.1730",
  "fin": "6.II.1740",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 247,
  "id": "benoit-xiv",
  "nom": "Benoît XIV",
  "debut": "17,22.VIII.1740",
  "fin": "3.V.1758",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 248,
  "id": "clement-xiii",
  "nom": "Clément XIII",
  "debut": "6,16.VII.1758",
  "fin": "2.II.1769",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 249,
  "id": "clement-xiv",
  "nom": "Clément XIV",
  "debut": "19,28.V, 4.VI.1769",
  "fin": "22.IX.1774",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 250,
  "id": "pie-vi",
  "nom": "Pie VI",
  "debut": "15,22.II.1775",
  "fin": "29.VIII.1799",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 251,
  "id": "pie-vii",
  "nom": "Pie VII",
  "debut": "14,21.III.1800",
  "fin": "20.VIII.1823",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 252,
  "id": "leon-xii",
  "nom": "Léon XII",
  "debut": "28.IX, 5.X.1823",
  "fin": "10.II.1829",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 253,
  "id": "pie-viii",
  "nom": "Pie VIII",
  "debut": "31.III, 5.IV.1829",
  "fin": "30.XI.1830",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 254,
  "id": "gregoire-xvi",
  "nom": "Grégoire XVI",
  "debut": "2,6.II.1831",
  "fin": "1.VI.1846",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 255,
  "id": "pie-ix",
  "nom": "Pie IX",
  "debut": "16,21.VI.1846",
  "fin": "7.II.1878",
  "enCours": false,
  "dossierDocuments": null
 },
 {
  "numero": 256,
  "id": "leon-xiii",
  "nom": "Léon XIII",
  "debut": "20.II, 3.III.1878",
  "fin": "20.VII.1903",
  "enCours": false,
  "dossierDocuments": "leo-xiii"
 },
 {
  "numero": 257,
  "id": "pie-x",
  "nom": "Pie X",
  "debut": "4,9.VIII.1903",
  "fin": "20.VIII.1914",
  "enCours": false,
  "dossierDocuments": "pius-x"
 },
 {
  "numero": 258,
  "id": "benoit-xv",
  "nom": "Benoît XV",
  "debut": "3,6.IX.1914",
  "fin": "22.I.1922",
  "enCours": false,
  "dossierDocuments": "benedict-xv"
 },
 {
  "numero": 259,
  "id": "pie-xi",
  "nom": "Pie XI",
  "debut": "6,12.II.1922",
  "fin": "10.II.1939",
  "enCours": false,
  "dossierDocuments": "pius-xi"
 },
 {
  "numero": 260,
  "id": "pie-xii",
  "nom": "Pie XII",
  "debut": "2,12.III.1939",
  "fin": "9.X.1958",
  "enCours": false,
  "dossierDocuments": "pius-xii"
 },
 {
  "numero": 261,
  "id": "jean-xxiii",
  "nom": "Jean XXIII",
  "debut": "28.X, 4.XI.1958",
  "fin": "3.VI.1963",
  "enCours": false,
  "dossierDocuments": "john-xxiii"
 },
 {
  "numero": 262,
  "id": "paul-vi",
  "nom": "Paul VI",
  "debut": "21,30.VI.1963",
  "fin": "6.VIII.1978",
  "enCours": false,
  "dossierDocuments": "paul-vi"
 },
 {
  "numero": 263,
  "id": "jean-paul-ier",
  "nom": "Jean-Paul Ier",
  "debut": "26.VIII, 3.IX.1978",
  "fin": "28.IX.1978",
  "enCours": false,
  "dossierDocuments": "john-paul-i"
 },
 {
  "numero": 264,
  "id": "jean-paul-ii",
  "nom": "Jean-Paul II",
  "debut": "16,22.X.1978",
  "fin": "2.IV.2005",
  "enCours": false,
  "dossierDocuments": "john-paul-ii"
 },
 {
  "numero": 265,
  "id": "benoit-xvi",
  "nom": "Benoît XVI",
  "debut": "19,24.IV.2005",
  "fin": "28.II.2013",
  "enCours": false,
  "dossierDocuments": "benedict-xvi"
 },
 {
  "numero": 266,
  "id": "francois",
  "nom": "François",
  "debut": "13,19.III.2013",
  "fin": "21.IV.2025",
  "enCours": false,
  "dossierDocuments": "francesco"
 },
 {
  "numero": 267,
  "id": "leon-xiv",
  "nom": "Léon XIV",
  "debut": "8,18.V.2025",
  "fin": null,
  "enCours": true,
  "dossierDocuments": "leo-xiv"
 }
];
