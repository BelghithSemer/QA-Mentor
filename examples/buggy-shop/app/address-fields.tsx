import type { Address } from '@/lib/data';

export function AddressFields({ address }: { address?: Address }) {
  return (
    <>
      <label>Name <input name="name" defaultValue={address?.name} /></label>
      <label>Street <input name="street" defaultValue={address?.street} /></label>
      <label>City <input name="city" defaultValue={address?.city} /></label>
      <label>Postcode <input name="postcode" defaultValue={address?.postcode} /></label>
    </>
  );
}
