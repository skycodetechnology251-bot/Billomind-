/** Badge colour for a CrazyShoppe order status. */
export const tone = (s: string) => (s === 'pending' ? 'warn' : s === 'cancelled' ? 'bad' : s === 'delivered' ? 'good' : 'brand') as 'warn' | 'bad' | 'good' | 'brand';
