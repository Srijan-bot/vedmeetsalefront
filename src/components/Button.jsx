
import { buttonClass } from './buttonStyles';

/** variant: primary | whatsapp | secondary | outline | ghost | link. size: default | sm | lg | icon. */
export default function Button({ variant, size, className, ...props }) {
  return <button className={buttonClass({ variant, size, className })} {...props} />;
}
