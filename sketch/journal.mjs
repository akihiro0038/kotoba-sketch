export const maxStories=8
export const describe=stories=>stories.map(s=>s.title+'。'+s.notes.map(n=>n.words).join('。')).join('　') || '会話を待っています。'
