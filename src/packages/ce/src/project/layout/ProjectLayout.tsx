import React from "react";
import {useSelectedLayoutSegment} from "next/navigation";
import {ResizablePanelGroup} from "@code0-tech/pictor/dist/components/resizable/Resizable";
import {WorkerProvider} from "@edition/flow/components/FlowWorkerProvider";
import {ReactFlowProvider} from "@xyflow/react";

interface ProjectLayoutProps {
    children: React.ReactNode
}

export const ProjectLayout: React.FC<ProjectLayoutProps> = ({children}) => {

    if (useSelectedLayoutSegment() === "files") return <>{children}</>

    return <ResizablePanelGroup orientation={"horizontal"}>
        <WorkerProvider>
            <ReactFlowProvider>
                {children}
            </ReactFlowProvider>
        </WorkerProvider>
    </ResizablePanelGroup>
}