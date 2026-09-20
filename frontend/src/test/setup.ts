import '@testing-library/jest-dom'
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

i18n.use(initReactI18next).init({
  lng: 'es',
  fallbackLng: 'es',
  ns: ['translation'],
  defaultNS: 'translation',
  resources: {
    es: {
      translation: {
        common: {
          cancel: 'Cancelar',
          confirm: 'Confirmar',
          deleting: 'Eliminando...',
        },
        debts: {
          statusLabels: {
            BORRADOR: 'Borrador',
            FUTURA: 'Futura',
            ACTIVA: 'Activa',
            PARCIALMENTE_PAGADA: 'Parcialmente Pagada',
            PAGADA: 'Pagada',
            VENCIDA: 'Vencida',
            ARCHIVADA: 'Archivada',
          },
        },
      },
    },
  },
})
