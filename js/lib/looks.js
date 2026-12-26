// How the athlete looks: skin and hair. The pictures in data/ are drawn with the first of each.
export const SKINS = [['s3', 'Tan', '#A3745A'], ['s1', 'Fair', '#D8AC93'], ['s2', 'Light', '#C2937A'], ['s4', 'Brown', '#7D553F'], ['s5', 'Dark brown', '#54382B'], ['s6', 'Deep', '#382620']];
export const HAIRS = [['h1', 'Dark brown', '#2B1D15'], ['h2', 'Black', '#121010'], ['h3', 'Brown', '#5A3A22'], ['h4', 'Fair', '#A57C46'], ['h5', 'Red', '#7E3517'], ['h6', 'Grey', '#8B8A86']];
const pick = (l, k) => (l.find(x => x[0] === k) || l[0]);
/** The colours for a saved choice. Anything not known falls back to the first. */
export const lookOf = v => ({ skin: pick(SKINS, v?.skin)[2], hair: pick(HAIRS, v?.hair)[2] });
/** The accent the pictures are drawn in. */
export const DRAWN = '#F4C02E';
