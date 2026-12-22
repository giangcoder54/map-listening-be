/**
 * What the page hides of a video that has subtitles drawn into its picture (source_videos.has_burned_subs / burned_subs_band):
 * false = nothing, true = the whole picture, a number = that percent of the height, from the bottom.
 */
export type Cover = boolean | number;
export const coverOf = (v?: { has_burned_subs?: unknown; burned_subs_band?: number | null } | null): Cover =>
	v?.has_burned_subs ? v.burned_subs_band ?? true : false;
