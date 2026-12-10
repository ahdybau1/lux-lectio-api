export type Rank =
  | "triduum"
  | "solemnity"
  | "feast"
  | "obligatory_memorial"
  | "optional_memorial"
  | "commemoration"
  | "sunday"
  | "weekday";

export type Color = "white" | "red" | "green" | "violet" | "rose" | "black";

export interface Celebration {
  /** Identifiant stable, indépendant de la langue. */
  id: string;
  /** Nom français (les autres langues passent par la table translation). */
  name: string;
  rank: Rank;
  /** Degré de la table de préséance : 1 = le plus élevé, 13 = le plus bas. */
  precedence: number;
  colors: Color[];
  /** Origine : temporal, general_roman, proper (calendrier national), exception. */
  source: "temporal" | "general_roman" | "proper" | "exception";
}
