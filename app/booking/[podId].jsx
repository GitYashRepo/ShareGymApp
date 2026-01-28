import React, { useMemo, useState, useEffect, useRef } from "react"
import {
   View,
   Text,
   ScrollView,
   StyleSheet,
   Pressable,
   SafeAreaView,
   Modal,
   Image,
   Alert,
   Linking
} from "react-native"
import { useLocalSearchParams } from "expo-router"
import api from "../../services/api"
import { useDispatch } from "react-redux"
import * as Notifications from "expo-notifications"
import { useSelector } from "react-redux"
import { fetchMyBookings } from "../../store/bookingSlice"
import { WebView } from "react-native-webview";
import {
   createPayPalOrder,
} from "../../store/paymentSlice";


const PAYPAL_SUCCESS_URL = "sardinaz://paypal-success";


const getLocalDateId = (date = new Date()) => {
   const y = date.getFullYear()
   const m = String(date.getMonth() + 1).padStart(2, "0")
   const d = String(date.getDate()).padStart(2, "0")
   return `${y}-${m}-${d}`
}

const buildSlotDate = (dayId, timeLabel) => {
   const [time, period] = timeLabel.split(" ")
   let [hour, minute] = time.split(":").map(Number)

   if (period === "PM" && hour !== 12) hour += 12
   if (period === "AM" && hour === 12) hour = 0

   const [y, m, d] = dayId.split("-").map(Number)
   return new Date(y, m - 1, d, hour, minute)
}

const isPastSlot = (dayId, startTime) => {
   if (dayId !== getLocalDateId()) return false
   return startTime < new Date()
}


const SLOT_PRICE = 39

const calculatePrice = (selectedSlots) => {
   const slots = Object.values(selectedSlots)
   let total = 0
   for (const slot of slots) {
      total += slot.persons * SLOT_PRICE
   }
   return total
}


const generateDates = () => {
   const today = new Date()
   today.setHours(0, 0, 0, 0)

   const dates = []
   const y = today.getFullYear()
   const m = today.getMonth()

   const addMonth = (year, month) => {
      const last = new Date(year, month + 1, 0).getDate()
      for (let d = 1; d <= last; d++) {
         const date = new Date(year, month, d)
         date.setHours(0, 0, 0, 0)
         if (date < today) continue

         dates.push({
            id: getLocalDateId(date),
            day: date.toLocaleDateString("en-US", { weekday: "short" }),
            date: date.getDate(),
            month: date.toLocaleDateString("en-US", {
               month: "long",
               year: "numeric",
            }),
            monthIndex: month,
         })
      }
   }

   addMonth(y, m)
   if (new Date(y, m + 1, 0).getDate() - today.getDate() <= 10) {
      addMonth(y, m + 1)
   }

   return dates
}


const TIME_SLOTS = (() => {
   const slots = []
   for (let h = 0; h < 24; h++) {
      for (let m of [0, 30]) {
         const period = h >= 12 ? "PM" : "AM"
         const displayHour = h % 12 === 0 ? 12 : h % 12
         const displayMinute = m === 0 ? "00" : "30"
         slots.push(`${displayHour}:${displayMinute} ${period}`)
      }
   }
   return slots
})()


const CELL_WIDTH = 72
const CELL_HEIGHT = 54
const TIME_COL_WIDTH = 70


export default function BookingScreen() {
   const dispatch = useDispatch()
   const hasConfirmedRef = useRef(false);
   const { podId } = useLocalSearchParams()
   const days = useMemo(() => generateDates(), [])
   const { bookings } = useSelector(state => state.booking)
   const [pod, setPod] = useState(null)
   const [availability, setAvailability] = useState({})
   const [selectedSlots, setSelectedSlots] = useState({})
   const [hasClickedPayNow, setHasClickedPayNow] = useState(false);
   const [slotModal, setSlotModal] = useState(false)
   const [paymentModal, setPaymentModal] = useState(false)
   const [paypalUrl, setPaypalUrl] = useState(null);


   const [activeSlot, setActiveSlot] = useState(null)
   const [persons, setPersons] = useState(1)

   const totalSlots = Object.keys(selectedSlots).length
   const totalPersons = Object.values(selectedSlots).reduce(
      (s, x) => s + x.persons,
      0
   )

   const totalAmount = calculatePrice(selectedSlots)

   const isTodayBooking = Object.values(selectedSlots).some(
      s => s.dayId === getLocalDateId()
   )


   const handlePayNow = async () => {
      hasConfirmedRef.current = false;
      try {
         const res = await dispatch(
            createPayPalOrder({ amount: totalAmount })
         ).unwrap();

         setPaypalUrl(res.approveUrl);
      } catch (err) {
         Alert.alert("Payment Error", "Unable to start PayPal payment");
      }
   };




   useEffect(() => {
      dispatch(fetchMyBookings())
   }, [])

   useEffect(() => {
      if (!podId) return

      api.get(`/pods/${podId}`)
         .then(r => setPod(r.data.data))
         .catch(err => console.log("❌ Pod fetch error:", err.response?.data))
   }, [podId])


   useEffect(() => {
      if (!podId || !pod) return

      days.forEach(async d => {
         try {
            const res = await api.get(
               `/bookings/availability/${podId}?date=${d.id}`
            )

            const map = {}
            res.data.data.forEach(s => {
               map[new Date(s.startTime).getTime()] = s
            })

            setAvailability(p => ({ ...p, [d.id]: map }))
         } catch (err) {
            console.log(
               "❌ Availability error:",
               err.response?.status,
               err.response?.data
            )
         }
      })
   }, [podId, pod])


   const openSlot = (day, time) => {
      const start = buildSlotDate(day.id, time)
      const key = start.getTime()
      if (myBookedSlots[key]) return
      if (selectedSlots[key]) return
      if (!pod) return

      const slot = availability[day.id]?.[key]
      const backendBooked = slot?.bookedPersons ?? 0
      const tempSelected = selectedSlots[key]?.persons ?? 0
      const maxCapacity = pod.maxCapacity ?? 1

      if (isPastSlot(day.id, start)) return

      const remainingCapacity =
         maxCapacity - backendBooked - tempSelected

      if (remainingCapacity <= 0) return
      setPersons(1)

      setActiveSlot({
         key,
         dayId: day.id,
         startTime: start,
         remainingCapacity,
      })

      setSlotModal(true)
   }





   const confirmSlot = () => {
      if (!activeSlot) return

      if (persons > activeSlot.remainingCapacity) {
         Alert.alert("Selected persons exceed available capacity")
         return
      }

      setSelectedSlots(p => ({
         ...p,
         [activeSlot.key]: { ...activeSlot, persons },
      }))

      setSlotModal(false)
      setActiveSlot(null)
   }

   const myBookedSlots = useMemo(() => {
      const map = {}
      bookings.forEach(b => {
         const start = new Date(b.startTime).getTime()
         map[start] = b.personsCount
      })
      return map
   }, [bookings])



   const removeSlot = () => {
      setSelectedSlots(p => {
         const n = { ...p }
         delete n[activeSlot.key]
         return n
      })
      setSlotModal(false)
      setActiveSlot(null)
   }

   let lastMonth = null

   return (
      <SafeAreaView style={styles.container}>
         <View style={styles.header}>
            <Text style={styles.headerTitle}>{days[0]?.month}</Text>
         </View>

         <ScrollView>
            <View style={styles.gridWrapper}>
               <View style={styles.timeColumn}>
                  <View style={{ height: CELL_HEIGHT }} />
                  {TIME_SLOTS.map(t => (
                     <View key={t} style={styles.timeCell}>
                        <Text style={styles.timeText}>{t}</Text>
                     </View>
                  ))}
               </View>

               <ScrollView horizontal>
                  <View>
                     <View style={styles.dayHeaderRow}>
                        {days.map(d => {
                           const gap =
                              lastMonth !== null &&
                              lastMonth !== d.monthIndex
                           lastMonth = d.monthIndex
                           return (
                              <View key={d.id}>
                                 {gap && <View style={styles.monthGap} />}
                                 <View style={styles.dayCell}>
                                    <Text style={styles.dayText}>{d.day}</Text>
                                    <Text style={styles.dateText}>{d.date}</Text>
                                 </View>
                              </View>
                           )
                        })}
                     </View>

                     {TIME_SLOTS.map(t => (
                        <View key={t} style={styles.slotRow}>
                           {days.map(d => {
                              const start = buildSlotDate(d.id, t)
                              const key = start.getTime()

                              const slot =
                                 availability[d.id]?.[key] || {
                                    bookedPersons: 0,
                                    maxCapacity: pod?.maxCapacity || 1,
                                 }

                              const isSelected = !!selectedSlots[key]
                              const isFull =
                                 slot.bookedPersons >= slot.maxCapacity
                              const isPast = isPastSlot(d.id, start)
                              const isMine = !!myBookedSlots[key]

                              return (
                                 <Pressable
                                    key={d.id}
                                    disabled={isFull || isPast || isSelected || isMine}
                                    onPress={() => openSlot(d, t)}
                                    style={[
                                       styles.slot,
                                       isSelected && styles.slotSelected,
                                       isMine && styles.slotMine,
                                       isFull && styles.slotFull,
                                       isPast && styles.slotPast,
                                    ]}
                                 >
                                    {isSelected ? (
                                       <Text style={styles.slotText}>
                                          {selectedSlots[key].persons}
                                       </Text>
                                    ) : slot.bookedPersons > 0 ? (
                                       <Text style={styles.slotText}>
                                          {slot.bookedPersons}/{slot.maxCapacity}
                                       </Text>
                                    ) : null}
                                 </Pressable>
                              )
                           })}
                        </View>
                     ))}
                  </View>
               </ScrollView>
            </View>
         </ScrollView>

         <View style={styles.footer}>
            <Text style={styles.footerText}>
               {totalSlots} Slot(s) · {totalPersons} Person(s)
            </Text>
            <Pressable
               style={styles.bookBtn}
               disabled={totalSlots === 0}
               onPress={() => setPaymentModal(true)}
            >
               <Text style={styles.bookText}>BOOK NOW</Text>
            </Pressable>
         </View>

         <Modal transparent visible={slotModal}>
            <View style={styles.modalBg}>
               <View style={styles.modal}>
                  <Pressable
                     style={styles.closeBtn}
                     onPress={() => {
                        setSlotModal(false)
                        setHasClickedPayNow(false)
                     }}
                  >
                     <Text style={styles.closeText}>✕</Text>
                  </Pressable>

                  <Text style={styles.modalTitle}>Select Persons</Text>

                  <View style={styles.counter}>
                     <Pressable
                        onPress={() =>
                           setPersons(p => Math.max(1, Number(p || 1) - 1))
                        }
                     >
                        <Text style={styles.counterBtn}>−</Text>
                     </Pressable>
                     <Text style={styles.counterVal}>{persons}</Text>
                     <Pressable
                        disabled={
                           !activeSlot || persons >= activeSlot.remainingCapacity
                        }
                        onPress={() =>
                           setPersons(p =>
                              Math.min(Number(p || 1) + 1, activeSlot.remainingCapacity)
                           )
                        }
                     >
                        <Text style={styles.counterBtn}>+</Text>
                     </Pressable>
                  </View>

                  <Pressable style={styles.confirmBtn} onPress={confirmSlot}>
                     <Text style={styles.confirmText}>CONFIRM</Text>
                  </Pressable>

                  {activeSlot && selectedSlots[activeSlot.key] && (
                     <Pressable onPress={removeSlot}>
                        <Text style={styles.removeText}>REMOVE</Text>
                     </Pressable>
                  )}
               </View>
            </View>
         </Modal>
         <Modal transparent visible={paymentModal}>
            <View style={styles.modalBg}>
               <View style={styles.modal}>
                  <Pressable
                     style={styles.closeBtn}
                     onPress={() => setPaymentModal(false)}
                  >
                     <Text style={styles.closeText}>✕</Text>
                  </Pressable>

                  <Text style={styles.modalTitle}>
                     Pay {totalAmount} HKD using PayPal
                  </Text>

                  <Text style={styles.paymentInfo}>
                     You will be redirected to PayPal to complete your payment.
                  </Text>

                  <Pressable
                     style={styles.payNowBtn}
                     onPress={handlePayNow}
                  >
                     <Text style={styles.payNowText}>PAY WITH PAYPAL</Text>
                  </Pressable>
               </View>
            </View>
         </Modal>


         {paypalUrl && (
            <Modal visible animationType="slide">
               <WebView
                  source={{ uri: paypalUrl }}
                  onShouldStartLoadWithRequest={async (request) => {
                     const { url } = request;
                     if (url.startsWith("sardinaz://paypal-success")) {
                        if (hasConfirmedRef.current) return false;
                        hasConfirmedRef.current = true;

                        const orderID = new URL(url).searchParams.get("token");
                        if (!orderID) return false;

                        try {
                           await dispatch(
                              confirmAndBook({
                                 orderID,
                                 podId,
                                 slots: Object.values(selectedSlots),
                                 date: Object.values(selectedSlots)[0].dayId,
                                 persons: totalPersons,
                              })
                           ).unwrap();
                           setPaypalUrl(null);
                           setPaymentModal(false);
                           setSelectedSlots({});
                           hasConfirmedRef.current = false;

                           Alert.alert(
                              "Payment Successful 🎉",
                              "Your booking has been confirmed."
                           );
                        } catch (err) {
                           setPaypalUrl(null);
                           Alert.alert(
                              "Payment Failed",
                              err?.message || "Amount refunded if charged"
                           );
                        }

                        return false;
                     }

                     if (url.includes("checkoutnow") && url.includes("thankyou")) {
                        setPaypalUrl(null);
                        Alert.alert("Payment Completed", "Returning to app");
                        return false;
                     }

                     if (url.includes("cancel")) {
                        setPaypalUrl(null);
                        Alert.alert("Payment Cancelled");
                        return false;
                     }
                     return true;
                  }}
               />
            </Modal>
         )}
      </SafeAreaView>
   )
}

const styles = StyleSheet.create({
   container: { flex: 1, backgroundColor: "#111", marginBottom: 80 },
   header: { padding: 16, backgroundColor: "#1c1c1c" },
   headerTitle: { color: "#FF6D00", fontWeight: "700", fontSize: 16 },
   gridWrapper: { flexDirection: "row" },
   timeColumn: { width: TIME_COL_WIDTH },
   timeCell: { height: CELL_HEIGHT, justifyContent: "center", alignItems: "center" },
   timeText: { color: "#aaa", fontSize: 11 },
   dayHeaderRow: { flexDirection: "row", height: CELL_HEIGHT },
   dayCell: { width: CELL_WIDTH, alignItems: "center", backgroundColor: "#222", paddingVertical: 6 },
   dayText: { color: "#aaa", fontSize: 12 },
   dateText: { color: "#fff", fontWeight: "700" },
   monthGap: { width: 10 },
   slotRow: { flexDirection: "row" },
   slot: { width: CELL_WIDTH, height: CELL_HEIGHT, borderWidth: 0.5, borderColor: "#333", justifyContent: "center", alignItems: "center", backgroundColor: "#2b2b2b" },
   slotSelected: { backgroundColor: "#FF6D00" },
   slotFull: { backgroundColor: "red" },
   slotPast: { backgroundColor: "#555", opacity: 0.6 },
   slotText: { color: "#fff", fontSize: 11 },
   footer: { backgroundColor: "#FF6D00", padding: 14, flexDirection: "row", justifyContent: "space-between" },
   footerText: { fontWeight: "700" },
   bookBtn: { backgroundColor: "#000", paddingHorizontal: 16, paddingVertical: 8, borderRadius: 6 },
   bookText: { color: "#FF6D00", fontWeight: "700" },
   modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", alignItems: "center" },
   modal: { width: 260, backgroundColor: "#222", padding: 20, borderRadius: 8, alignItems: "center" },
   modalTitle: { color: "#fff", marginBottom: 16 },
   counter: { flexDirection: "row", alignItems: "center", marginBottom: 16 },
   counterBtn: { color: "#FF6D00", fontSize: 24, paddingHorizontal: 20 },
   counterVal: { color: "#fff", fontSize: 18 },
   confirmBtn: { backgroundColor: "#FF6D00", padding: 10, borderRadius: 6, width: "100%", alignItems: "center", marginTop: 8 },
   confirmText: { fontWeight: "700" },
   removeText: { color: "red", marginTop: 8 },
   uploadBtn: { marginVertical: 12 },
   uploadText: { color: "#FF6D00" },
   closeBtn: { position: "absolute", top: 10, right: 10 },
   closeText: { color: "#aaa", fontSize: 18, fontWeight: "700" },
   downloadBtn: { marginTop: 10, borderWidth: 1, borderColor: "#FF6D00", padding: 10, borderRadius: 6 },
   downloadText: { color: "#FF6D00", fontWeight: "700" },
   slotMine: {
      backgroundColor: "#444",
      opacity: 0.6,
   },
   paymentInfo: {
      color: "#ccc",
      fontSize: 13,
      textAlign: "center",
      marginBottom: 16,
      lineHeight: 18,
   },
   payNowBtn: {
      backgroundColor: "#000",
      borderWidth: 1,
      borderColor: "#FF6D00",
      paddingVertical: 10,
      paddingHorizontal: 20,
      borderRadius: 6,
      marginBottom: 12,
   },
   payNowText: {
      color: "#FF6D00",
      fontWeight: "700",
   },
})
