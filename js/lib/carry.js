// Things on their way to a page: a picture shared from another app, or a recipe picked from the chef list.
const held = {};
export const carry = { put: (k, v) => { held[k] = v; }, take: k => { const v = held[k]; delete held[k]; return v; } };
