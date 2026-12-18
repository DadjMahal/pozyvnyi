/** Відкрити чат звідусіль: з slug — тред із військовим, без — список тредів */
export const openChat = (slug?: string) => window.dispatchEvent(new CustomEvent('pz:open-chat', { detail: { slug } }));
