import React from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import i18next, { type TFunction } from 'i18next';
import { render, screen } from '@testing-library/react';
import type { Order } from '@openmrs/esm-framework';
import { type GroupedOrders } from '../../types';
import ListOrderDetails from './list-order-details.component';

const groupedOrdersWithStatus = (fulfillerStatus: string | null): GroupedOrders => ({
  patientUuid: 'patient-uuid-1',
  totalOrders: 1,
  urgencyCounts: {},
  orders: [],
  originalOrders: [
    {
      uuid: 'order-uuid-1',
      orderNumber: 'ORD-001',
      display: 'Blood Test',
      dateActivated: '2021-06-01',
      fulfillerStatus,
      orderer: { uuid: 'orderer-uuid-1', display: 'Dr. Test' },
    } as unknown as Order,
  ],
});

// The shared react-i18next mock always returns the English default. These tests need real
// translations, so useTranslation is backed by an i18next instance in the language under test.
const translation = vi.hoisted(() => ({ t: null as TFunction }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: translation.t }) }));

const frenchTranslations = {
  fulfillerStatusCompleted: 'Terminé',
  fulfillerStatusDeclined: 'Refusé',
  fulfillerStatusDraft: 'Brouillon',
  fulfillerStatusInProgress: 'En cours',
  fulfillerStatusOnHold: 'En attente',
  fulfillerStatusReceived: 'Reçu',
  orderNotPicked: 'Demande non prise en charge',
};

async function useLanguage(lng: 'en' | 'fr') {
  const i18n = i18next.createInstance();
  await i18n.init({ lng, resources: lng === 'fr' ? { fr: { translation: frenchTranslations } } : {} });
  translation.t = i18n.t.bind(i18n);
}

describe('ListOrderDetails status pill', () => {
  beforeAll(async () => {
    await useLanguage('en');
  });

  it.each([
    ['RECEIVED', 'Received'],
    ['IN_PROGRESS', 'In progress'],
    ['ON_HOLD', 'On hold'],
    ['EXCEPTION', 'Exception'],
    ['COMPLETED', 'Completed'],
    ['DECLINED', 'Declined'],
    ['DRAFT', 'Draft'],
    [null, 'Order not picked'],
  ])('shows %s as "%s" and keeps the status in data-status', (status, label) => {
    render(<ListOrderDetails groupedOrders={groupedOrdersWithStatus(status)} />);

    expect(screen.getByText(label)).toHaveAttribute('data-status', (status ?? 'Order not picked').replace('_', ' '));
  });

  it('falls back to the status name in sentence case for an unknown status', () => {
    render(<ListOrderDetails groupedOrders={groupedOrdersWithStatus('SENT_TO_REFERENCE_LAB')} />);

    expect(screen.getByText('Sent to reference lab')).toBeInTheDocument();
  });
});

describe('ListOrderDetails status pill in French', () => {
  beforeAll(async () => {
    await useLanguage('fr');
  });

  it.each([
    ['RECEIVED', 'Reçu'],
    ['IN_PROGRESS', 'En cours'],
    ['ON_HOLD', 'En attente'],
    ['COMPLETED', 'Terminé'],
    ['DECLINED', 'Refusé'],
    ['DRAFT', 'Brouillon'],
    [null, 'Demande non prise en charge'],
  ])('shows %s as "%s" instead of the raw status', (status, label) => {
    render(<ListOrderDetails groupedOrders={groupedOrdersWithStatus(status)} />);

    expect(screen.getByText(label)).toHaveAttribute('data-status', (status ?? 'Order not picked').replace('_', ' '));
    expect(screen.queryByText('In progress')).not.toBeInTheDocument();
  });
});
