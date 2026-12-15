import { useState } from "react";
import { EyeIcon, EyeSlashIcon } from "@heroicons/react/24/outline";

function PasswordInput({ name, value, onChange, placeholder, className }) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="relative w-full">
      <input type={showPassword ? "text" : "password"} name={name} value={value} onChange={onChange} placeholder={placeholder} className={`${className} w-full box-border pr-10`} />

      <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 right-3 flex items-center">

        {
            showPassword ? ( <EyeSlashIcon className="h-6 w-6 text-gray-600 mt-1.5" /> )
                      : ( <EyeIcon className="h-6 w-6 text-gray-600 mt-1.5" />) 
        }
   
      </button>
    </div>
  );
}
export default PasswordInput