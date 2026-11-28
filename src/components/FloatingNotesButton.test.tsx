import { fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import { FloatingNotesButton } from './FloatingNotesButton';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

describe('FloatingNotesButton', () => {
  it('navigates to /notas when pressed', async () => {
    // render() is async in this project's @testing-library/react-native version — must await it.
    const { getByText } = await render(<FloatingNotesButton />);
    fireEvent.press(getByText('Notas'));
    expect(router.push).toHaveBeenCalledWith('/notas');
  });
});
