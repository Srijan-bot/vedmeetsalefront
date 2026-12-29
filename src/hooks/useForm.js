import { useCallback, useId, useState } from 'react';

/**
 * State of a form. Spread field('name') on an input, or call change({ name: value }).
 * change also takes a function, which gets the current values and returns the changes.
 */
export function useForm(initialValues) {
  const formId = useId();
  const [values, setValues] = useState(initialValues);

  const change = useCallback(
    (changes) => setValues((current) => ({ ...current, ...(typeof changes === 'function' ? changes(current) : changes) })),
    [],
  );

  const field = (name) => ({
    id: `${formId}-${name}`,
    value: values[name] ?? '',
    onChange: (event) => change({ [name]: event.target.value }),
  });

  return { values, change, field };
}
