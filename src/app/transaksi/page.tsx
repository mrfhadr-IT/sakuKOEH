import React from 'react';
import LegacyLayout from '@/components/LegacyLayout';
import Transactions from '@/components/Transactions';

export default function Page() {
  return (
    <LegacyLayout>
      <Transactions />
    </LegacyLayout>
  );
}
