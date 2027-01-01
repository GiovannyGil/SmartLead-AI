import type { Metadata } from 'next';
import { ContactsView } from '@/features/contacts/components/contacts-view';

export const metadata: Metadata = {
  title: 'Contactos',
};

export default function ContactosPage() {
  return <ContactsView />;
}
