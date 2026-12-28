import { useId, useState } from 'react';

/** State of a form. Spread field('name') on an input, or call change({ name: value }). */
export function useForm(initialValues) {
  const formId = useId();
  const [values, setValues] = useState(initialValues);

  const change = (changes) => setValues((current) => ({ ...current, ...changes }));

  const field = (name) => ({
    id: `${formId}-${name}`,
    value: values[name] ?? '',
    onChange: (event) => change({ [name]: event.target.value }),
  });

  return { values, change, field };
}
