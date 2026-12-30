import React from "react";
import {ViewportPortal} from "@xyflow/react";
import {Button, Spacing, Text} from "@code0-tech/pictor";
import {LineWobble} from 'ldrs/react'
import 'ldrs/react/LineWobble.css'

// A failed request never finishes loading. The proxy gives up on a request after 30 seconds.
const SLOW_AFTER = 40_000

export const FlowBuilderLoadingComponent: React.FC = () => {

    const [index, setIndex] = React.useState(0)
    const [slow, setSlow] = React.useState(false)

    const loadingTexts = React.useMemo(() => [
        "Preparing flow data",
        "Loading node and edge definitions",
        "Calculating perfect layout"
    ], [])

    React.useEffect(() => {
        const intervalId = setInterval(() => {
            setIndex(current => (current + 1) % loadingTexts.length)
        }, 2000)

        return () => clearInterval(intervalId)
    }, [loadingTexts])

    React.useEffect(() => {
        const timeoutId = setTimeout(() => setSlow(true), SLOW_AFTER)

        return () => clearTimeout(timeoutId)
    }, [])

    return (
        <ViewportPortal>
            <div style={{
                left: "50%",
                top: "50%",
                transform: "translate(-50%, -50%)",
                position: 'absolute',
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexDirection: "column"
            }}>
                <LineWobble
                    size="200"
                    stroke="5"
                    bgOpacity="0.5"
                    speed="2"
                    color="rgba(255, 255, 255, 0.15)"
                />
                <Spacing spacing={"xl"}/>
                <Text size="md">{slow ? "Your flow is still not ready" : loadingTexts[index]}</Text>
                <Spacing spacing={"xs"}/>
                <Text hierarchy={"tertiary"} style={{
                    margin: "0 20%",
                    textAlign: "center"
                }}>
                    {slow
                        ? "This takes longer than expected. A request may have failed. Reload the page to try again."
                        : "We are running requests to prepare your flow. This may take a few moments."}
                </Text>
                {slow && <>
                    <Spacing spacing={"xl"}/>
                    <Button className={"nopan"} style={{pointerEvents: "all"}} onClick={() => window.location.reload()}>
                        Reload page
                    </Button>
                </>}
            </div>
        </ViewportPortal>
    )
}
