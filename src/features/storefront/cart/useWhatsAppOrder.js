import { useState } from 'react';
import { getWhatsAppUrl } from '@/config/contact';
import { getProblems, rememberDetails, tidyDetails } from './deliveryDetails';
import { useDeliveryDetails } from './useDeliveryDetails';

/**
 * The delivery form and the button that sends it. The button marks what is missing, or opens WhatsApp with
 * the text from getMessage(details) typed. The website itself stores and sends nothing.
 */
export function useWhatsAppOrder(getMessage) {
  const form = useDeliveryDetails();
  const [wasTried, setWasTried] = useState(false);
  const [isOpened, setIsOpened] = useState(false);
  const problems = getProblems(form.values);

  function handleSubmit(event) {
    event.preventDefault();
    const [firstProblem] = Object.keys(problems);
    if (firstProblem) {
      setWasTried(true);
      document.getElementById(form.field(firstProblem).id).focus();
      return;
    }
    rememberDetails(form.values);
    window.open(getWhatsAppUrl(getMessage(tidyDetails(form.values))), '_blank', 'noopener');
    setIsOpened(true);
  }

  return { form, problems: wasTried ? problems : {}, isOpened, handleSubmit };
}
