import React from 'react';

export interface FlagProps {
    country: string;
}

export default function Flag({country}: FlagProps) {
    return country ? (
        <img
            className="icon icon-flag"
            src={`https://cdn.jsdelivr.net/gh/lipis/flag-icons@7.10.0/flags/4x3/${country.toLowerCase()}.svg`}
        />
    ) : null;
}
