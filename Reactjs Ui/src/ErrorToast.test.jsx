import React from 'react';
import {afterEach,test,expect,vi} from 'vitest';
import {render,screen,fireEvent,act} from '@testing-library/react';
import ErrorToast,{ToastProvider} from './ErrorToast';
afterEach(()=>vi.useRealTimers());
test('toast remains readable while hovered and can be dismissed without changing the form',()=>{
 vi.useFakeTimers();
 const view=render(<ToastProvider><input aria-label="Draft" defaultValue="Unsaved content"/><ErrorToast message="Please try again."/></ToastProvider>);
 const alert=screen.getByRole('alert');
 fireEvent.mouseEnter(alert);act(()=>vi.advanceTimersByTime(20000));
 expect(screen.getByRole('alert')).toBeTruthy();
 fireEvent.mouseLeave(alert);act(()=>vi.advanceTimersByTime(12000));
 expect(screen.queryByRole('alert')).toBeNull();
 view.rerender(<ToastProvider><input aria-label="Draft" defaultValue="Unsaved content"/><ErrorToast message="Another attempt failed."/></ToastProvider>);
 fireEvent.click(screen.getByRole('button',{name:'Dismiss notification'}));
 expect(screen.queryByRole('alert')).toBeNull();
 expect(screen.getByLabelText('Draft').value).toBe('Unsaved content');
});
test('errors in a modal stay inside its accessible top layer and clear on unmount',()=>{
 const view=render(<ToastProvider><dialog open><ErrorToast message="Unable to save changes."/></dialog></ToastProvider>);
 expect(screen.getByRole('alert').closest('dialog')).toBeTruthy();
 view.rerender(<ToastProvider><p>Library</p></ToastProvider>);
 expect(screen.queryByRole('alert')).toBeNull();
});
