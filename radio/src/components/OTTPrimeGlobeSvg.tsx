import React from 'react';

interface OTTPrimeGlobeSvgProps {
  className?: string;
  size?: number | string;
}

export const OTTPrimeGlobeSvg: React.FC<OTTPrimeGlobeSvgProps> = ({
  className = '',
  size = 56,
}) => {
  return <img src="./prime.svg" alt="OTTPrime" className={className} style={{width:size,height:size,objectFit:"contain"}}/>;
};
