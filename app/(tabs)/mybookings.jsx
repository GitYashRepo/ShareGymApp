import { useMemo, useState } from "react"
import {
   View,
   Text,
   StyleSheet,
   FlatList,
   Pressable,
} from "react-native"
import { MaterialCommunityIcons } from "@expo/vector-icons"
import { useEffect } from "react"
import { useDispatch, useSelector } from "react-redux"
import { fetchMyBookings } from "../../store/bookingSlice"

const STATUS_CONFIG = {
   upcoming: {
      label: "Upcoming",
      color: "#00E676",
      icon: "calendar-clock",
   },
   completed: {
      label: "Completed",
      color: "#4FC3F7",
      icon: "check-circle",
   },
   cancelled: {
      label: "Cancelled",
      color: "#FF5252",
      icon: "close-circle",
   },
}

const FILTERS = [
   { key: "all", label: "All" },
   { key: "upcoming", label: "Upcoming" },
   { key: "completed", label: "Completed" },
   { key: "cancelled", label: "Cancelled" },
]

export default function MyBookingsScreen() {
   const dispatch = useDispatch()
   const { bookings, loading } = useSelector((state) => state.booking)
   const [filter, setFilter] = useState("all")
   const [dropdownOpen, setDropdownOpen] = useState(false)


   useEffect(() => {
      dispatch(fetchMyBookings())
   }, [])


   const filteredBookings = useMemo(() => {
      let list = bookings.map((b) => {
         const now = new Date()
         const status =
            b.status === "cancelled"
               ? "cancelled"
               : new Date(b.endTime) < now
                  ? "completed"
                  : "upcoming"

         return {
            id: b._id,
            title: b.gymPod?.name || "Gym Pod",
            date: b.slotDate,
            time: `${new Date(b.startTime).toLocaleTimeString([], {
               hour: "2-digit",
               minute: "2-digit",
            })} - ${new Date(b.endTime).toLocaleTimeString([], {
               hour: "2-digit",
               minute: "2-digit",
            })}`,
            duration: `${b.slotsCount * 30} min`,
            status,
         }
      })

      if (filter === "all") return list
      return list.filter((b) => b.status === filter)
   }, [filter, bookings])


   const renderItem = ({ item }) => {
      const status = STATUS_CONFIG[item.status]

      return (
         <View style={styles.card}>
            <View style={styles.row}>
               <Text style={styles.title}>{item.title}</Text>

               <View style={styles.statusBadge}>
                  <MaterialCommunityIcons
                     name={status.icon}
                     size={14}
                     color={status.color}
                  />
                  <Text style={[styles.statusText, { color: status.color }]}>
                     {status.label}
                  </Text>
               </View>
            </View>

            <View style={styles.infoRow}>
               <MaterialCommunityIcons name="calendar" size={16} color="#aaa" />
               <Text style={styles.infoText}>{item.date}</Text>
            </View>

            <View style={styles.infoRow}>
               <MaterialCommunityIcons
                  name="clock-outline"
                  size={16}
                  color="#aaa"
               />
               <Text style={styles.infoText}>{item.time}</Text>
            </View>

            <View style={styles.infoRow}>
               <MaterialCommunityIcons
                  name="timer-outline"
                  size={16}
                  color="#aaa"
               />
               <Text style={styles.infoText}>{item.duration}</Text>
            </View>
         </View>
      )
   }

   return (
      <View style={styles.container}>
         <View style={styles.filterWrapper}>
            <Pressable
               style={styles.filterButton}
               onPress={() => setDropdownOpen((p) => !p)}
            >
               <Text style={styles.filterText}>
                  Filter: {FILTERS.find((f) => f.key === filter).label}
               </Text>
               <MaterialCommunityIcons
                  name={dropdownOpen ? "chevron-up" : "chevron-down"}
                  size={20}
                  color="#fff"
               />
            </Pressable>

            {dropdownOpen && (
               <View style={styles.dropdown}>
                  {FILTERS.map((f) => (
                     <Pressable
                        key={f.key}
                        style={styles.dropdownItem}
                        onPress={() => {
                           setFilter(f.key)
                           setDropdownOpen(false)
                        }}
                     >
                        <Text style={styles.dropdownText}>{f.label}</Text>
                     </Pressable>
                  ))}
               </View>
            )}
         </View>

         {filteredBookings.length === 0 ? (
            <View style={styles.emptyState}>
               <MaterialCommunityIcons
                  name="calendar-remove"
                  size={64}
                  color="#555"
               />
               <Text style={styles.emptyText}>No bookings found</Text>
            </View>
         ) : (
            <FlatList
               data={filteredBookings}
               keyExtractor={(item) => item.id}
               renderItem={renderItem}
               contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
               showsVerticalScrollIndicator={false}
            />
         )}
      </View>
   )
}

const styles = StyleSheet.create({
   container: {
      flex: 1,
      backgroundColor: "#121212",
   },

   filterWrapper: {
      padding: 16,
      borderBottomWidth: 1,
      borderBottomColor: "#2A2A2A",
      zIndex: 10,
   },

   filterButton: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: "#1E1E1E",
      padding: 12,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: "#333",
   },

   filterText: {
      color: "#fff",
      fontWeight: "700",
   },

   dropdown: {
      marginTop: 8,
      backgroundColor: "#1E1E1E",
      borderRadius: 8,
      borderWidth: 1,
      borderColor: "#333",
      overflow: "hidden",
   },

   dropdownItem: {
      padding: 12,
      borderBottomWidth: 1,
      borderBottomColor: "#2A2A2A",
   },

   dropdownText: {
      color: "#fff",
      fontSize: 14,
   },

   card: {
      backgroundColor: "#1E1E1E",
      borderRadius: 12,
      padding: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: "#2A2A2A",
   },

   row: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 10,
   },

   title: {
      fontSize: 16,
      fontWeight: "700",
      color: "#fff",
   },

   statusBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
   },

   statusText: {
      fontSize: 12,
      fontWeight: "700",
   },

   infoRow: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 6,
   },

   infoText: {
      marginLeft: 8,
      fontSize: 13,
      color: "#ccc",
   },

   emptyState: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
   },

   emptyText: {
      fontSize: 18,
      fontWeight: "700",
      color: "#fff",
      marginTop: 12,
   },
})
