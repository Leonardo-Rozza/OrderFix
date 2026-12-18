import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TelefonoWhatsappAyuda } from './TelefonoWhatsappAyuda';

describe('TelefonoWhatsappAyuda', () => {
  it('shows the number WhatsApp will use', () => {
    render(<TelefonoWhatsappAyuda value="011 15 4555-0199" />);
    expect(screen.getByText('Para WhatsApp se va a usar +54 9 1145550199')).toBeVisible();
  });
  it('asks for the area code when it cannot be completed', () => {
    render(<TelefonoWhatsappAyuda value="4555-0199" />);
    expect(screen.getByText('Agregá la característica (por ejemplo 11) para que funcione WhatsApp.')).toBeVisible();
  });
  it('renders nothing for an empty field', () => {
    const { container } = render(<TelefonoWhatsappAyuda value="" />);
    expect(container).toBeEmptyDOMElement();
  });
});
