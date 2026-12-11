"use client";

import React from "react";
import {Turnstile} from "@marsidev/react-turnstile";
import {CaptchaProviderBasic} from "@code0-tech/sagittarius-graphql-types";

export interface UserCaptchaComponentProps {
    provider: CaptchaProviderBasic | null
    resetKey: number
    onTokenChange: (token: string | null) => void
}

export const UserCaptchaComponent: React.FC<UserCaptchaComponentProps> = (props) => {

    const {provider, resetKey, onTokenChange} = props

    const handleSuccess = React.useCallback((token: string) => onTokenChange(token), [onTokenChange])
    const handleReset = React.useCallback(() => onTokenChange(null), [onTokenChange])

    if (provider?.cloudflareTurnstile?.sitekey) {
        return <div style={{marginBottom: "1.3rem"}}>
            <Turnstile key={resetKey}
                       siteKey={provider.cloudflareTurnstile.sitekey}
                       options={{theme: "dark", size: "flexible"}}
                       onSuccess={handleSuccess}
                       onExpire={handleReset}
                       onError={handleReset}/>
        </div>
    }

    return null
}
