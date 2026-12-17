import {StorageObjectService} from "../services/StorageObject.service"
import {StorageObject} from "../services/StorageObject.types"
import {toast} from "@code0-tech/pictor/dist/components/toast/Toast"

export const downloadFile = async (service: StorageObjectService, file: StorageObject) => {
    try {
        const link = document.createElement("a")
        link.href = await service.downloadUrl(file.id)
        link.download = file.fileName
        link.click()
    } catch (reason) {
        toast({title: reason instanceof Error ? reason.message : "Download failed.", color: "error"})
    }
}
