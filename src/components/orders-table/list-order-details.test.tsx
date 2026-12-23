import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { showModal, type Order } from '@openmrs/esm-framework';
import { type GroupedOrders } from '../../types';
import ListOrderDetails from './list-order-details.component';

const baseOrder = {
  uuid: 'order-uuid-1',
  orderNumber: 'ORD-001',
  display: 'Blood Test',
  dateActivated: '2021-06-01',
  fulfillerStatus: 'RECEIVED',
  urgency: null,
  orderer: { uuid: 'orderer-uuid-1', display: 'Dr. Test', person: { display: 'Dr. Test' } },
  instructions: null,
  fulfillerComment: null,
};

const makeGroupedOrders = (orderPatch: object = {}): GroupedOrders => ({
  patientUuid: 'patient-uuid-1',
  totalOrders: 1,
  urgencyCounts: {},
  orders: [],
  originalOrders: [{ ...baseOrder, ...orderPatch } as unknown as Order],
});

describe('ListOrderDetails — order reason', () => {
  it('shows the coded order reason display when orderReason is set', () => {
    render(
      <ListOrderDetails
        groupedOrders={makeGroupedOrders({ orderReason: { uuid: 'concept-uuid-1', display: 'Fever screening' } })}
      />,
    );

    expect(screen.getByText('Order reason:')).toBeInTheDocument();
    expect(screen.getByText('Fever screening')).toBeInTheDocument();
  });

  it('shows the non-coded order reason when only orderReasonNonCoded is set', () => {
    render(
      <ListOrderDetails
        groupedOrders={makeGroupedOrders({ orderReasonNonCoded: 'Patient requested routine check' })}
      />,
    );

    expect(screen.getByText('Patient requested routine check')).toBeInTheDocument();
  });

  it('shows "--" when neither orderReason nor orderReasonNonCoded is set', () => {
    render(<ListOrderDetails groupedOrders={makeGroupedOrders()} />);

    expect(screen.getByText('Order reason:')).toBeInTheDocument();
    expect(screen.getByText('--')).toBeInTheDocument();
  });

  it('prefers the coded orderReason over orderReasonNonCoded when both are set', () => {
    render(
      <ListOrderDetails
        groupedOrders={makeGroupedOrders({
          orderReason: { uuid: 'concept-uuid-2', display: 'Malaria screening' },
          orderReasonNonCoded: 'Should not appear',
        })}
      />,
    );

    expect(screen.getByText('Malaria screening')).toBeInTheDocument();
    expect(screen.queryByText('Should not appear')).not.toBeInTheDocument();
  });
});

describe('ListOrderDetails — editing completed results', () => {
  const patient = { uuid: 'patient-uuid-1', person: { display: 'Test Patient' } };
  const completedOrder = (n: number, display: string) => ({
    ...baseOrder,
    uuid: `order-uuid-${n}`,
    orderNumber: `ORD-00${n}`,
    display,
    fulfillerStatus: 'COMPLETED',
    patient,
  });
  const renderOrders = (orders: Array<object>) =>
    render(
      <ListOrderDetails
        groupedOrders={{
          patientUuid: 'patient-uuid-1',
          totalOrders: orders.length,
          urgencyCounts: {},
          orders: [],
          originalOrders: orders as unknown as Array<Order>,
        }}
      />,
    );

  it('opens the edit modal with the completed order', async () => {
    const user = userEvent.setup();
    renderOrders([completedOrder(1, 'Malaria smear')]);

    await user.click(screen.getByRole('button', { name: 'Edit results' }));

    expect(showModal).toHaveBeenCalledTimes(1);
    expect(showModal).toHaveBeenCalledWith(
      'edit-lab-results-modal',
      expect.objectContaining({
        orders: [expect.objectContaining({ uuid: 'order-uuid-1' })],
        patient,
        workspaceName: 'lab-app-test-results-form-workspace',
      }),
    );
  });

  it('gives each completed order its own edit action that passes only that order', async () => {
    const user = userEvent.setup();
    renderOrders([
      completedOrder(1, 'Malaria smear'),
      completedOrder(2, 'Blood count'),
      completedOrder(3, 'Haemoglobin'),
    ]);

    const buttons = screen.getAllByRole('button', { name: 'Edit results' });
    expect(buttons).toHaveLength(3);

    for (const [index, uuid] of ['order-uuid-1', 'order-uuid-2', 'order-uuid-3'].entries()) {
      await user.click(buttons[index]);
      const props = vi.mocked(showModal).mock.calls.at(-1)[1] as { orders: Array<Order>; patient: unknown };
      expect(props.orders.map((order) => order.uuid)).toEqual([uuid]);
      expect(props.patient).toBe(patient);
    }
    expect(showModal).toHaveBeenCalledTimes(3);
  });

  it('shows no edit action on an order that is not completed', () => {
    renderOrders([
      completedOrder(1, 'Malaria smear'),
      { ...completedOrder(2, 'Blood count'), fulfillerStatus: 'IN_PROGRESS' },
    ]);

    expect(screen.getAllByRole('button', { name: 'Edit results' })).toHaveLength(1);
  });
});
